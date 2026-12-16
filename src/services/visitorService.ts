import { CloudSyncConfig } from '../types';
import { getMetaValue, setMetaValue } from '../db/database';
import { getSupabaseClient } from './cloudSyncService';

const VISITOR_LS_KEY = 'hsc_study_os_visitor_id';
const VISITOR_META_KEY = 'siteVisitorId';
const TAB_SESSION_KEY = 'hsc_study_os_tab_session_id';
const LOCAL_TOTAL_KEY = 'hsc_study_os_local_total_visitors';
const LOCAL_TABS_KEY = 'hsc_study_os_local_live_tabs';
const BASELINE_VISITORS = 290;

export type VisitorConnectionState =
  | 'unconfigured'
  | 'connecting'
  | 'live'
  | 'offline';

export interface VisitorStatsSnapshot {
  liveVisitors: number | null;
  totalVisitors: number | null;
  connectionState: VisitorConnectionState;
  needsSchemaSetup: boolean;
}

// Guard at module level so React re-renders or strict-mode double-mounts do not double-count
// a single page load, while refreshing or revisiting the site ALWAYS counts as a new visit.
let recordedPageVisitMode: string | null = null;
let inFlightPageVisitMode: string | null = null;

function generateVisitorUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const rand = () => Math.floor((1 + Math.random()) * 0x10000).toString(16).slice(1);
  return `${rand()}${rand()}-${rand()}-4${rand().slice(1)}-${rand()}-${rand()}${rand()}${rand()}`;
}

export function getOrCreateTabSessionId(): string {
  try {
    if (typeof sessionStorage !== 'undefined') {
      const existing = sessionStorage.getItem(TAB_SESSION_KEY);
      if (existing && existing.length >= 6 && existing.length <= 128) {
        return existing;
      }
      const created = generateVisitorUuid();
      sessionStorage.setItem(TAB_SESSION_KEY, created);
      return created;
    }
  } catch {
    // Ignore sessionStorage restrictions
  }
  return generateVisitorUuid();
}

export async function getOrCreateVisitorId(): Promise<string> {
  try {
    const lsVal = typeof localStorage !== 'undefined' ? localStorage.getItem(VISITOR_LS_KEY) : null;
    if (lsVal && lsVal.length >= 8 && lsVal.length <= 128) {
      if (typeof indexedDB !== 'undefined') {
        setMetaValue(VISITOR_META_KEY, lsVal).catch(() => undefined);
      }
      return lsVal;
    }
  } catch {
    // Ignore storage read failures
  }

  if (typeof indexedDB !== 'undefined') {
    try {
      const idbVal = await getMetaValue<string>(VISITOR_META_KEY);
      if (typeof idbVal === 'string' && idbVal.length >= 8 && idbVal.length <= 128) {
        try {
          localStorage.setItem(VISITOR_LS_KEY, idbVal);
        } catch {
          // Ignore
        }
        return idbVal;
      }
    } catch {
      // Ignore
    }
  }

  const freshId = generateVisitorUuid();
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(VISITOR_LS_KEY, freshId);
    }
  } catch {
    // Ignore
  }
  if (typeof indexedDB !== 'undefined') {
    setMetaValue(VISITOR_META_KEY, freshId).catch(() => undefined);
  }
  return freshId;
}

function isNativeOrFileRuntime(): boolean {
  if (typeof window === 'undefined') return true;
  const proto = window.location.protocol;
  return proto === 'capacitor:' || proto === 'file:' || proto === 'ionic:';
}

function incrementLocalTotalVisitor(): number {
  let current = BASELINE_VISITORS;
  try {
    const raw = localStorage.getItem(LOCAL_TOTAL_KEY);
    if (raw !== null) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed >= BASELINE_VISITORS) {
        current = Math.floor(parsed);
      } else if (Number.isFinite(parsed) && parsed >= 0) {
        current = Math.floor(parsed) + BASELINE_VISITORS;
      }
    }
  } catch {
    // Ignore
  }

  if (recordedPageVisitMode !== 'local') {
    current += 1;
    recordedPageVisitMode = 'local';
    try {
      localStorage.setItem(LOCAL_TOTAL_KEY, String(current));
    } catch {
      // Ignore
    }
  }

  return current;
}

function subscribeLocalOfflineFallback(
  tabSessionId: string,
  onUpdate: (patch: Partial<VisitorStatsSnapshot>) => void
): () => void {
  const total = incrementLocalTotalVisitor();

  const updateLocalLiveTabs = (removeSelf = false): number => {
    const now = Date.now();
    let map: Record<string, number> = {};
    try {
      const raw = localStorage.getItem(LOCAL_TABS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, number>;
        if (parsed && typeof parsed === 'object') {
          map = parsed;
        }
      }
    } catch {
      map = {};
    }

    const pruned: Record<string, number> = {};
    for (const [k, ts] of Object.entries(map)) {
      if (typeof ts === 'number' && now - ts < 30_000) {
        pruned[k] = ts;
      }
    }

    if (removeSelf) {
      delete pruned[tabSessionId];
    } else {
      pruned[tabSessionId] = now;
    }

    try {
      localStorage.setItem(LOCAL_TABS_KEY, JSON.stringify(pruned));
    } catch {
      // Ignore
    }

    return Math.max(removeSelf ? 0 : 1, Object.keys(pruned).length);
  };

  const liveCount = updateLocalLiveTabs(false);
  onUpdate({
    liveVisitors: liveCount,
    totalVisitors: total,
    connectionState: 'offline',
    needsSchemaSetup: false,
  });

  const heartbeat = window.setInterval(() => {
    onUpdate({
      liveVisitors: updateLocalLiveTabs(false),
    });
  }, 10_000);

  const onStorage = (e: StorageEvent) => {
    if (e.key === LOCAL_TOTAL_KEY && e.newValue) {
      const nextTotal = Number(e.newValue);
      if (Number.isFinite(nextTotal)) {
        onUpdate({ totalVisitors: nextTotal });
      }
    } else if (e.key === LOCAL_TABS_KEY) {
      onUpdate({ liveVisitors: updateLocalLiveTabs(false) });
    }
  };

  const onPageHide = () => {
    updateLocalLiveTabs(true);
  };

  window.addEventListener('storage', onStorage);
  window.addEventListener('pagehide', onPageHide);

  return () => {
    window.clearInterval(heartbeat);
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('pagehide', onPageHide);
    updateLocalLiveTabs(true);
  };
}

function subscribeBuiltInServerCounters(
  tabSessionId: string,
  onUpdate: (patch: Partial<VisitorStatsSnapshot>) => void
): () => void {
  if (isNativeOrFileRuntime()) {
    return subscribeLocalOfflineFallback(tabSessionId, onUpdate);
  }

  let disposed = false;
  let eventSource: EventSource | null = null;
  let heartbeatTimer: number | null = null;
  let fallbackCleanup: (() => void) | null = null;
  let hasLiveBackend = false;

  onUpdate({ connectionState: 'connecting', needsSchemaSetup: false });

  const applyServerPayload = (payload: unknown) => {
    if (disposed || typeof payload !== 'object' || payload === null) return;
    const data = payload as { totalVisitors?: unknown; liveVisitors?: unknown };
    const total = Number(data.totalVisitors);
    const live = Number(data.liveVisitors);
    const patch: Partial<VisitorStatsSnapshot> = {
      connectionState: 'live',
      needsSchemaSetup: false,
    };
    if (Number.isFinite(total)) patch.totalVisitors = total;
    if (Number.isFinite(live)) patch.liveVisitors = live;
    hasLiveBackend = true;
    onUpdate(patch);
  };

  const switchToOfflineFallback = () => {
    if (disposed || fallbackCleanup) return;
    if (eventSource) {
      eventSource.close();
      eventSource = null;
    }
    if (heartbeatTimer !== null) {
      window.clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    fallbackCleanup = subscribeLocalOfflineFallback(tabSessionId, onUpdate);
  };

  const recordOrFetchVisit = async () => {
    const shouldIncrement =
      recordedPageVisitMode !== 'server' && inFlightPageVisitMode !== 'server';

    try {
      if (shouldIncrement) {
        inFlightPageVisitMode = 'server';
        const res = await fetch('/api/visitors/visit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: tabSessionId }),
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = await res.json();
        recordedPageVisitMode = 'server';
        inFlightPageVisitMode = null;
        applyServerPayload(json);
      } else {
        const res = await fetch('/api/visitors/heartbeat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: tabSessionId }),
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = await res.json();
        applyServerPayload(json);
      }
    } catch {
      inFlightPageVisitMode = null;
      if (!hasLiveBackend) {
        switchToOfflineFallback();
      }
    }
  };

  const sendHeartbeat = async () => {
    if (disposed || fallbackCleanup) return;
    try {
      const res = await fetch('/api/visitors/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: tabSessionId }),
      });
      if (!res.ok) return;
      const json = await res.json();
      applyServerPayload(json);
    } catch {
      if (!hasLiveBackend) {
        switchToOfflineFallback();
      }
    }
  };

  void recordOrFetchVisit();

  if (typeof EventSource !== 'undefined') {
    eventSource = new EventSource('/api/visitors/stream');
    eventSource.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data);
        applyServerPayload(parsed);
      } catch {
        // Ignore malformed SSE keepalive frames
      }
    };
    eventSource.onerror = () => {
      if (!hasLiveBackend && !disposed) {
        // Let initial fetch decide whether backend exists or static fallback is needed
      }
    };
  }

  heartbeatTimer = window.setInterval(() => {
    void sendHeartbeat();
  }, 12_000);

  const handleVisibility = () => {
    if (document.visibilityState === 'visible') {
      void sendHeartbeat();
    }
  };

  const handlePageHide = () => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([JSON.stringify({ sessionId: tabSessionId })], {
          type: 'application/json',
        });
        navigator.sendBeacon('/api/visitors/leave', blob);
      }
    } catch {
      // Ignore unload errors
    }
  };

  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('pagehide', handlePageHide);

  return () => {
    disposed = true;
    document.removeEventListener('visibilitychange', handleVisibility);
    window.removeEventListener('pagehide', handlePageHide);
    if (heartbeatTimer !== null) {
      window.clearInterval(heartbeatTimer);
    }
    if (eventSource) {
      eventSource.close();
    }
    if (fallbackCleanup) {
      fallbackCleanup();
    } else {
      handlePageHide();
    }
  };
}

export function subscribeVisitorCounters(
  config: CloudSyncConfig,
  onUpdate: (patch: Partial<VisitorStatsSnapshot>) => void
): () => void {
  const tabSessionId = getOrCreateTabSessionId();
  const client = getSupabaseClient(config);

  // When Supabase is not configured, use the built-in Express server API (/api/visitors)
  // with automatic offline fallback so Live & Total visitors always work immediately.
  if (!client || !config.enabled) {
    return subscribeBuiltInServerCounters(tabSessionId, onUpdate);
  }

  let disposed = false;
  let presenceChannel: ReturnType<typeof client.channel> | null = null;
  let statsChannel: ReturnType<typeof client.channel> | null = null;
  let fallbackCleanup: (() => void) | null = null;

  onUpdate({ connectionState: 'connecting', needsSchemaSetup: false });

  const switchToBuiltInServer = () => {
    if (disposed || fallbackCleanup) return;
    if (presenceChannel) {
      void presenceChannel.untrack();
      void client.removeChannel(presenceChannel);
      presenceChannel = null;
    }
    if (statsChannel) {
      void client.removeChannel(statsChannel);
      statsChannel = null;
    }
    fallbackCleanup = subscribeBuiltInServerCounters(tabSessionId, onUpdate);
  };

  const recordOrReadSupabaseVisit = async (visitorId: string) => {
    const modeKey = `supabase:${config.supabaseUrl}`;
    const shouldIncrement =
      recordedPageVisitMode !== modeKey && inFlightPageVisitMode !== modeKey;

    try {
      if (shouldIncrement) {
        inFlightPageVisitMode = modeKey;
        const { data, error } = await client.rpc('record_site_visit', {
          p_visitor_id: visitorId,
        });

        if (disposed) return;

        if (error) {
          inFlightPageVisitMode = null;
          const msg = error.message.toLowerCase();
          const missingFn =
            error.code === '42883' ||
            error.code === 'PGRST202' ||
            error.code === '42P01' ||
            msg.includes('record_site_visit') ||
            msg.includes('site_visitor_stats');

          if (missingFn) {
            onUpdate({ totalVisitors: null, needsSchemaSetup: true });
            return;
          }

          const { data: row } = await client
            .from('site_visitor_stats')
            .select('total_visitors')
            .eq('id', 'global')
            .maybeSingle();

          if (!disposed && row && typeof row.total_visitors === 'number') {
            onUpdate({ totalVisitors: row.total_visitors, needsSchemaSetup: false });
          }
          return;
        }

        recordedPageVisitMode = modeKey;
        inFlightPageVisitMode = null;

        if (typeof data === 'number' || typeof data === 'string') {
          const parsed = Number(data);
          if (!Number.isNaN(parsed)) {
            onUpdate({ totalVisitors: parsed, needsSchemaSetup: false });
          }
        }
      } else {
        const { data: row } = await client
          .from('site_visitor_stats')
          .select('total_visitors')
          .eq('id', 'global')
          .maybeSingle();

        if (!disposed && row && typeof row.total_visitors === 'number') {
          onUpdate({ totalVisitors: row.total_visitors, needsSchemaSetup: false });
        }
      }
    } catch {
      inFlightPageVisitMode = null;
      if (!isNativeOrFileRuntime()) {
        switchToBuiltInServer();
      }
    }
  };

  const init = async () => {
    const visitorId = await getOrCreateVisitorId();
    if (disposed) return;

    void recordOrReadSupabaseVisit(visitorId);

    statsChannel = client
      .channel('hsc-study-os:total-visitors')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'site_visitor_stats',
          filter: 'id=eq.global',
        },
        (payload) => {
          if (disposed) return;
          const nextRow = payload.new as { total_visitors?: number | string } | undefined;
          if (nextRow && nextRow.total_visitors !== undefined) {
            const val = Number(nextRow.total_visitors);
            if (!Number.isNaN(val)) {
              onUpdate({ totalVisitors: val, needsSchemaSetup: false });
            }
          }
        }
      )
      .subscribe();

    // Key live presence by tabSessionId so multiple open tabs/visitors are tracked accurately
    presenceChannel = client.channel('hsc-study-os:live-visitors', {
      config: {
        presence: {
          key: tabSessionId,
        },
      },
    });

    const syncPresenceCount = () => {
      if (disposed || !presenceChannel) return;
      const state = presenceChannel.presenceState();
      const count = Math.max(1, Object.keys(state).length);
      onUpdate({
        liveVisitors: count,
        connectionState: 'live',
      });
    };

    presenceChannel
      .on('presence', { event: 'sync' }, syncPresenceCount)
      .on('presence', { event: 'join' }, syncPresenceCount)
      .on('presence', { event: 'leave' }, syncPresenceCount)
      .subscribe(async (status) => {
        if (disposed || !presenceChannel) return;
        if (status === 'SUBSCRIBED') {
          await presenceChannel.track({
            visitor_id: visitorId,
            tab_session_id: tabSessionId,
            joined_at: new Date().toISOString(),
          });
          syncPresenceCount();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          if (!isNativeOrFileRuntime()) {
            switchToBuiltInServer();
          } else {
            onUpdate({ connectionState: 'offline' });
          }
        }
      });

    const handlePageHide = () => {
      if (presenceChannel) {
        void presenceChannel.untrack();
      }
    };

    const handleOnline = () => {
      if (!disposed) {
        void recordOrReadSupabaseVisit(visitorId);
      }
    };

    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('online', handleOnline);
    };
  };

  let detachWindowListeners: (() => void) | undefined;
  void init().then((cleanupFn) => {
    if (disposed && cleanupFn) {
      cleanupFn();
    } else {
      detachWindowListeners = cleanupFn;
    }
  });

  return () => {
    disposed = true;
    detachWindowListeners?.();
    fallbackCleanup?.();
    if (presenceChannel) {
      void presenceChannel.untrack();
      void client.removeChannel(presenceChannel);
    }
    if (statsChannel) {
      void client.removeChannel(statsChannel);
    }
  };
}
