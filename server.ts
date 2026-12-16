import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const BASELINE_VISITORS = 290;
const LIVE_TTL_MS = 35_000;

const DATA_DIR = path.resolve(__dirname, '.data');
const VISITOR_FILE = path.join(DATA_DIR, 'visitors.json');

interface VisitorStoreData {
  totalVisitors: number;
  updatedAt: string;
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadVisitorStore(): VisitorStoreData {
  ensureDataDir();
  try {
    if (fs.existsSync(VISITOR_FILE)) {
      const raw = fs.readFileSync(VISITOR_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<VisitorStoreData>;
      const count = Number(parsed.totalVisitors);
      if (Number.isFinite(count) && count >= BASELINE_VISITORS) {
        return {
          totalVisitors: Math.floor(count),
          updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
        };
      }
      if (Number.isFinite(count) && count >= 0) {
        const seeded = Math.floor(count) + BASELINE_VISITORS;
        const next = { totalVisitors: seeded, updatedAt: new Date().toISOString() };
        saveVisitorStore(next);
        return next;
      }
    }
  } catch {
    // Fall through to baseline initialization
  }

  const initial: VisitorStoreData = {
    totalVisitors: BASELINE_VISITORS,
    updatedAt: new Date().toISOString(),
  };
  saveVisitorStore(initial);
  return initial;
}

function saveVisitorStore(data: VisitorStoreData) {
  ensureDataDir();
  const tmpFile = `${VISITOR_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpFile, VISITOR_FILE);
}

let visitorStore = loadVisitorStore();
const activeSessions = new Map<string, number>();
const sseClients = new Set<express.Response>();

function pruneExpiredSessions(now = Date.now()): boolean {
  let removed = false;
  for (const [sid, lastSeen] of activeSessions.entries()) {
    if (now - lastSeen > LIVE_TTL_MS) {
      activeSessions.delete(sid);
      removed = true;
    }
  }
  return removed;
}

function getSnapshot() {
  pruneExpiredSessions();
  return {
    totalVisitors: visitorStore.totalVisitors,
    liveVisitors: activeSessions.size,
    baseline: BASELINE_VISITORS,
  };
}

function broadcastSnapshot() {
  const payload = `data: ${JSON.stringify(getSnapshot())}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

function sanitizeSessionId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 4 || trimmed.length > 128) return null;
  return trimmed;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);

  app.use(express.json({ limit: '16kb' }));
  app.use(express.text({ type: 'text/plain', limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/visitors', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(getSnapshot());
  });

  app.post('/api/visitors/visit', (req, res) => {
    const body = (typeof req.body === 'object' && req.body !== null ? req.body : {}) as {
      sessionId?: unknown;
    };
    const sid = sanitizeSessionId(body.sessionId);
    const now = Date.now();

    if (sid) {
      activeSessions.set(sid, now);
    }

    visitorStore = {
      totalVisitors: visitorStore.totalVisitors + 1,
      updatedAt: new Date(now).toISOString(),
    };
    saveVisitorStore(visitorStore);

    const snapshot = getSnapshot();
    broadcastSnapshot();
    res.setHeader('Cache-Control', 'no-store');
    res.json(snapshot);
  });

  app.post('/api/visitors/heartbeat', (req, res) => {
    const body = (typeof req.body === 'object' && req.body !== null ? req.body : {}) as {
      sessionId?: unknown;
    };
    const sid = sanitizeSessionId(body.sessionId);
    const prevCount = getSnapshot().liveVisitors;

    if (sid) {
      activeSessions.set(sid, Date.now());
    }

    const snapshot = getSnapshot();
    if (snapshot.liveVisitors !== prevCount) {
      broadcastSnapshot();
    }

    res.setHeader('Cache-Control', 'no-store');
    res.json(snapshot);
  });

  app.post('/api/visitors/leave', (req, res) => {
    let rawBody: unknown = req.body;
    if (typeof rawBody === 'string') {
      try {
        rawBody = JSON.parse(rawBody);
      } catch {
        rawBody = {};
      }
    }
    const body = (typeof rawBody === 'object' && rawBody !== null ? rawBody : {}) as {
      sessionId?: unknown;
    };
    const sid = sanitizeSessionId(body.sessionId);
    if (sid && activeSessions.delete(sid)) {
      broadcastSnapshot();
    }
    res.status(204).end();
  });

  app.get('/api/visitors/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    sseClients.add(res);
    res.write(`data: ${JSON.stringify(getSnapshot())}\n\n`);

    const keepAlive = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 20_000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  // Periodic cleanup of expired live sessions and push updates if count drops
  setInterval(() => {
    if (pruneExpiredSessions()) {
      broadcastSnapshot();
    }
  }, 10_000);

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`HSC Study OS server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
