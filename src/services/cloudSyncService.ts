import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { AppBackupPayload, AuthUser, CloudSyncConfig, UserProfile } from '../types';
import {
  deleteMetaValue,
  exportAllDataToJson,
  getMetaValue,
  importBackupFromJson,
  saveCloudConfig,
  setMetaValue,
} from '../db/database';

const memoryAuthStorage = new Map<string, string>();

/**
 * Stores Supabase session tokens inside IndexedDB (rather than localStorage)
 * so Web, PWA, and Capacitor Android share persistent sign-in state securely.
 */
const supabaseIdbStorage = {
  async getItem(key: string): Promise<string | null> {
    if (typeof indexedDB === 'undefined') {
      return memoryAuthStorage.get(key) ?? null;
    }
    try {
      const val = await getMetaValue<string>(`sb:${key}`);
      return typeof val === 'string' ? val : null;
    } catch {
      return memoryAuthStorage.get(key) ?? null;
    }
  },
  async setItem(key: string, value: string): Promise<void> {
    memoryAuthStorage.set(key, value);
    if (typeof indexedDB === 'undefined') return;
    try {
      await setMetaValue(`sb:${key}`, value);
    } catch {
      // Fallback already persisted in memory
    }
  },
  async removeItem(key: string): Promise<void> {
    memoryAuthStorage.delete(key);
    if (typeof indexedDB === 'undefined') return;
    try {
      await deleteMetaValue(`sb:${key}`);
    } catch {
      // Ignore
    }
  },
};

export function getEnvSupabaseConfig(): { url: string; key: string } {
  const env =
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  const url = (env.VITE_SUPABASE_URL ?? '').trim().replace(/\/$/, '');
  const key = (
    env.VITE_SUPABASE_PUBLISHABLE_KEY ??
    env.VITE_SUPABASE_ANON_KEY ??
    ''
  ).trim();
  return { url, key };
}

export function resolveEffectiveCloudConfig(savedConfig: CloudSyncConfig): CloudSyncConfig {
  const env = getEnvSupabaseConfig();
  if (env.url && env.key) {
    return {
      ...savedConfig,
      enabled: true,
      supabaseUrl: env.url,
      supabaseAnonKey: env.key,
    };
  }
  const manualUrl = savedConfig.supabaseUrl.trim().replace(/\/$/, '');
  const manualKey = savedConfig.supabaseAnonKey.trim();
  return {
    ...savedConfig,
    supabaseUrl: manualUrl,
    supabaseAnonKey: manualKey,
    enabled: Boolean(savedConfig.enabled && manualUrl && manualKey),
  };
}

export function validateSupabaseConfig(url: string, key: string): { ok: boolean; message: string } {
  const cleanUrl = url.trim().replace(/\/$/, '');
  const cleanKey = key.trim();
  if (!cleanUrl || !cleanKey) {
    return {
      ok: false,
      message: 'Enter both your Supabase Project URL and Publishable / Anon Key.',
    };
  }
  try {
    const parsed = new URL(cleanUrl);
    if (parsed.protocol !== 'https:') {
      return { ok: false, message: 'Supabase Project URL must start with https://' };
    }
  } catch {
    return { ok: false, message: 'Enter a valid https:// Supabase Project URL.' };
  }
  if (cleanKey.toLowerCase().includes('service_role') || cleanKey.startsWith('sb_secret_')) {
    return {
      ok: false,
      message: 'Never enter a secret or service_role key in the client app. Use the public publishable/anon key only.',
    };
  }
  return { ok: true, message: 'Configuration looks valid.' };
}

const clientCache = new Map<string, SupabaseClient>();

export function getSupabaseClient(config: CloudSyncConfig): SupabaseClient | null {
  const validation = validateSupabaseConfig(config.supabaseUrl, config.supabaseAnonKey);
  if (!validation.ok) return null;

  const cleanUrl = config.supabaseUrl.trim().replace(/\/$/, '');
  const cleanKey = config.supabaseAnonKey.trim();
  const cacheKey = `${cleanUrl}::${cleanKey}`;

  const existing = clientCache.get(cacheKey);
  if (existing) return existing;

  const client = createClient(cleanUrl, cleanKey, {
    auth: {
      storage: supabaseIdbStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  clientCache.set(cacheKey, client);
  return client;
}

function mapSupabaseUser(user: User | null | undefined): AuthUser | null {
  if (!user || !user.email) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const fullName = typeof meta.full_name === 'string' ? meta.full_name : undefined;
  return {
    id: user.id,
    email: user.email,
    fullName,
    createdAt: user.created_at,
  };
}

export async function testCloudConnection(
  config: CloudSyncConfig
): Promise<{ ok: boolean; message: string }> {
  const validation = validateSupabaseConfig(config.supabaseUrl, config.supabaseAnonKey);
  if (!validation.ok) return validation;

  try {
    const cleanUrl = config.supabaseUrl.trim().replace(/\/$/, '');
    const res = await fetch(`${cleanUrl}/auth/v1/health`, {
      headers: {
        apikey: config.supabaseAnonKey.trim(),
      },
    });
    if (res.ok || res.status === 401 || res.status === 404) {
      return {
        ok: true,
        message: 'Connected to Supabase Auth & Database. Ready for user accounts and sync.',
      };
    }
    return { ok: false, message: `Supabase responded with HTTP ${res.status}.` };
  } catch {
    return { ok: false, message: 'Could not reach Supabase endpoint (you may be offline).' };
  }
}

export async function getCurrentAuthUser(config: CloudSyncConfig): Promise<AuthUser | null> {
  const client = getSupabaseClient(config);
  if (!client) return null;
  try {
    const { data, error } = await client.auth.getSession();
    if (error) return null;
    return mapSupabaseUser(data.session?.user);
  } catch {
    return null;
  }
}

export function subscribeAuthState(
  config: CloudSyncConfig,
  onChange: (user: AuthUser | null) => void
): () => void {
  const client = getSupabaseClient(config);
  if (!client) return () => {};
  const { data } = client.auth.onAuthStateChange((_event, session) => {
    onChange(mapSupabaseUser(session?.user));
  });
  return () => data.subscription.unsubscribe();
}

export async function signUpWithEmail(params: {
  config: CloudSyncConfig;
  email: string;
  password: string;
  fullName: string;
  profile?: UserProfile | null;
}): Promise<{
  ok: boolean;
  user: AuthUser | null;
  needsEmailVerification?: boolean;
  message: string;
}> {
  const client = getSupabaseClient(params.config);
  if (!client) {
    return {
      ok: false,
      user: null,
      message: 'Supabase is not connected yet. Add your Supabase URL and Publishable Key first.',
    };
  }

  const email = params.email.trim().toLowerCase();
  const fullName = params.fullName.trim() || 'Student';
  const redirectOrigin =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? `${window.location.origin}/account`
      : undefined;

  const { data, error } = await client.auth.signUp({
    email,
    password: params.password,
    options: {
      emailRedirectTo: redirectOrigin,
      data: {
        full_name: fullName,
        academic_year: params.profile?.academicYear ?? 'HSC 2027',
        board: params.profile?.board ?? 'Dhaka',
        group: params.profile?.group ?? 'Science',
      },
    },
  });

  if (error) {
    return { ok: false, user: null, message: error.message };
  }

  const mapped = mapSupabaseUser(data.user);
  const needsEmailVerification = Boolean(data.user && !data.session);

  if (data.session && mapped) {
    await saveCloudConfig({
      ...params.config,
      enabled: true,
      userEmail: mapped.email,
    });
    return {
      ok: true,
      user: mapped,
      needsEmailVerification: false,
      message: 'Account created and signed in.',
    };
  }

  return {
    ok: true,
    user: null,
    needsEmailVerification,
    message:
      'Account created! Please check your email inbox to confirm your email address, then sign in.',
  };
}

export async function signInWithEmail(params: {
  config: CloudSyncConfig;
  email: string;
  password: string;
}): Promise<{ ok: boolean; user: AuthUser | null; message: string }> {
  const client = getSupabaseClient(params.config);
  if (!client) {
    return {
      ok: false,
      user: null,
      message: 'Supabase is not connected yet. Add your Supabase URL and Publishable Key first.',
    };
  }

  const { data, error } = await client.auth.signInWithPassword({
    email: params.email.trim().toLowerCase(),
    password: params.password,
  });

  if (error) {
    return { ok: false, user: null, message: error.message };
  }

  const mapped = mapSupabaseUser(data.user);
  if (mapped) {
    await saveCloudConfig({
      ...params.config,
      enabled: true,
      userEmail: mapped.email,
    });
  }

  return {
    ok: true,
    user: mapped,
    message: 'Signed in successfully.',
  };
}

export async function signOutSupabase(config: CloudSyncConfig): Promise<void> {
  const client = getSupabaseClient(config);
  if (!client) return;
  try {
    await client.auth.signOut();
  } catch {
    // Ignore network failures during local sign-out
  }
  await saveCloudConfig({
    ...config,
    userEmail: undefined,
  });
}

export async function sendPasswordReset(params: {
  config: CloudSyncConfig;
  email: string;
}): Promise<{ ok: boolean; message: string }> {
  const client = getSupabaseClient(params.config);
  if (!client) {
    return {
      ok: false,
      message: 'Supabase is not connected yet.',
    };
  }
  const redirectTo =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? `${window.location.origin}/account`
      : undefined;

  const { error } = await client.auth.resetPasswordForEmail(params.email.trim().toLowerCase(), {
    redirectTo,
  });

  if (error) {
    return { ok: false, message: error.message };
  }
  return {
    ok: true,
    message: 'Password reset instructions sent to your email address.',
  };
}

export async function pushCloudSnapshot(
  config: CloudSyncConfig,
  user: AuthUser,
  profile?: UserProfile | null
): Promise<{ ok: boolean; message: string; syncedAt?: string }> {
  const client = getSupabaseClient(config);
  if (!client) {
    return { ok: false, message: 'Supabase cloud sync is not configured.' };
  }

  try {
    const snapshot: AppBackupPayload = await exportAllDataToJson();
    const now = new Date().toISOString();

    const { error } = await client.from('hsc_study_backups').upsert(
      {
        user_id: user.id,
        payload: snapshot,
        updated_at: now,
      },
      { onConflict: 'user_id' }
    );

    if (error) {
      if (error.code === '42P01' || error.message.toLowerCase().includes('hsc_study_backups')) {
        return {
          ok: false,
          message:
            'Table "hsc_study_backups" not found in Supabase yet. Run the SQL snippet below in your Supabase SQL Editor.',
        };
      }
      return { ok: false, message: `Sync failed: ${error.message}` };
    }

    // Best-effort profile metadata sync if student_profiles table exists
    if (profile) {
      await client
        .from('student_profiles')
        .upsert(
          {
            id: user.id,
            full_name: profile.name || user.fullName || 'Student',
            academic_year: profile.academicYear,
            board: profile.board,
            academic_group: profile.group,
            updated_at: now,
          },
          { onConflict: 'id' }
        )
        .then(() => undefined, () => undefined);
    }

    await saveCloudConfig({
      ...config,
      enabled: true,
      userEmail: user.email,
      lastSyncedAt: now,
    });
    return { ok: true, message: 'Workspace synced to Supabase cloud.', syncedAt: now };
  } catch {
    return { ok: false, message: 'Network unavailable — local IndexedDB data remains safe.' };
  }
}

export async function fetchCloudBackupMeta(
  config: CloudSyncConfig,
  user: AuthUser
): Promise<{ exists: boolean; updatedAt?: string }> {
  const client = getSupabaseClient(config);
  if (!client) return { exists: false };
  try {
    const { data, error } = await client
      .from('hsc_study_backups')
      .select('updated_at')
      .eq('user_id', user.id)
      .maybeSingle();
    if (error || !data) return { exists: false };
    return { exists: true, updatedAt: data.updated_at as string | undefined };
  } catch {
    return { exists: false };
  }
}

export async function pullCloudSnapshot(
  config: CloudSyncConfig,
  user: AuthUser
): Promise<{ ok: boolean; message: string; syncedAt?: string }> {
  const client = getSupabaseClient(config);
  if (!client) {
    return { ok: false, message: 'Supabase cloud sync is not configured.' };
  }

  try {
    const { data, error } = await client
      .from('hsc_study_backups')
      .select('payload, updated_at')
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) {
      if (error.code === '42P01' || error.message.toLowerCase().includes('hsc_study_backups')) {
        return {
          ok: false,
          message:
            'Table "hsc_study_backups" not found in Supabase yet. Run the SQL snippet below in your Supabase SQL Editor.',
        };
      }
      return { ok: false, message: `Restore failed: ${error.message}` };
    }

    if (!data || !data.payload) {
      return { ok: false, message: 'No cloud backup found for this account yet.' };
    }

    await importBackupFromJson(JSON.stringify(data.payload));
    const syncedAt = (data.updated_at as string | undefined) ?? new Date().toISOString();
    await saveCloudConfig({
      ...config,
      enabled: true,
      userEmail: user.email,
      lastSyncedAt: syncedAt,
    });

    return { ok: true, message: 'Cloud backup restored to this device.', syncedAt };
  } catch {
    return { ok: false, message: 'Could not reach Supabase cloud backup.' };
  }
}
