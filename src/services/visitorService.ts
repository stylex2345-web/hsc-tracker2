import { CloudSyncConfig } from '../types';
import { getMetaValue, setMetaValue } from '../db/database';
import { getSupabaseClient } from './cloudSyncService';

const VISITOR_LS_KEY = 'hsc_study_os_visitor_id';
const VISITOR_META_KEY = 'siteVisitorId';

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

function generateVisitorUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const rand = () => Math.floor((1 + Math.random()) * 0x10000).toString(16).slice(1);
  return `${rand()}${rand()}-${rand()}-4${rand().slice(1)}-${rand()}-${rand()}${rand()}${rand()}`;
}

/**
 * Resolves a stable per-device anonymous visitor ID across tabs/reloads
 * so Supabase Realtime Presence and unique total visitor counts never double-count refreshes.
 */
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

export function subscribeVisitorCounters(
  config: CloudSyncConfig,
  onUpdate: (patch: Partial<VisitorStatsSnapshot>) => void
): () => void {
  const client = getSupabaseClient(config);
  if (!client || !config.enabled) {
    onUpdate({
      liveVisitors: null,
      totalVisitors: null,
      connectionState: 'unconfigured',
      needsSchemaSetup: false,
    });
    return () => {};
  }

  let disposed = false;
  let presenceChannel: ReturnType<typeof client.channel> | null = null;
  let statsChannel: ReturnType<typeof client.channel> | null = null;

  onUpdate({ connectionState: 'connecting', needsSchemaSetup: false });

  const recordVisit = async (visitorId: string) => {
    try {
      const { data, error } = await client.rpc('record_site_visit', {
        p_visitor_id: visitorId,
      });

      if (disposed) return;

      if (error) {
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

        // Fallback read from stats table if RPC had a transient issue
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

      if (typeof data === 'number' || typeof data === 'string') {
        const parsed = Number(data);
        if (!Number.isNaN(parsed)) {
          onUpdate({ totalVisitors: parsed, needsSchemaSetup: false });
        }
      }
    } catch {
      // Offline or transient network failure; keep current state
    }
  };

  const init = async () => {
    const visitorId = await getOrCreateVisitorId();
    if (disposed) return;

    // 1. Atomic unique total visitor count + live Postgres changes subscription
    void recordVisit(visitorId);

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

    // 2. Real-time Presence channel keyed by visitorId (deduplicates multiple tabs per visitor)
    presenceChannel = client.channel('hsc-study-os:live-visitors', {
      config: {
        presence: {
          key: visitorId,
        },
      },
    });

    const syncPresenceCount = () => {
      if (disposed || !presenceChannel) return;
      const state = presenceChannel.presenceState();
      const count = Object.keys(state).length;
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
            joined_at: new Date().toISOString(),
          });
          syncPresenceCount();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          onUpdate({ connectionState: 'offline' });
        }
      });

    const handlePageHide = () => {
      if (presenceChannel) {
        void presenceChannel.untrack();
      }
    };

    const handleOnline = () => {
      if (!disposed) {
        void recordVisit(visitorId);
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
    if (presenceChannel) {
      void presenceChannel.untrack();
      void client.removeChannel(presenceChannel);
    }
    if (statsChannel) {
      void client.removeChannel(statsChannel);
    }
  };
}
