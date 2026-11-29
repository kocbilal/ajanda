import { AgendaItem, Category, PersistedAgendaData, SyncConfig } from '../types/agenda';

const SYNC_CONFIG_KEY = 'ajanda_sync_config_v1';

/** Normalize user-entered URL into the exact api.php endpoint URL. */
export function resolveApiUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) return './api.php';
  if (trimmed.endsWith('api.php')) return trimmed;
  return `${trimmed}/api.php`;
}

/** Normalize base server URL for storage (strip trailing /api.php and trailing slash). */
export function normalizeServerUrl(rawUrl: string): string {
  let u = rawUrl.trim();
  if (!u) return '';
  if (!/^https?:\/\//i.test(u) && !u.startsWith('.')) {
    u = `https://${u}`;
  }
  u = u.replace(/\/api\.php$/i, '').replace(/\/+$/, '');
  return u;
}

export function loadSyncConfig(): SyncConfig | null {
  try {
    const raw = localStorage.getItem(SYNC_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SyncConfig>;
    if (typeof parsed.serverUrl === 'string' && typeof parsed.token === 'string' && parsed.token) {
      return { serverUrl: parsed.serverUrl, token: parsed.token };
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveSyncConfig(cfg: SyncConfig | null): void {
  try {
    if (!cfg) {
      localStorage.removeItem(SYNC_CONFIG_KEY);
    } else {
      localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(cfg));
    }
  } catch {
    // ignore
  }
}

export function getHostedBaseUrl(): string {
  // Works for both subdomain (https://ajanda.domain.com/) and subfolder (https://domain.com/ajanda/)
  const url = new URL('./', window.location.href);
  return url.href.replace(/\/+$/, '');
}

export async function pingServer(serverUrl: string): Promise<{ ok: boolean; requiresAuth?: boolean }> {
  try {
    const res = await fetch(`${resolveApiUrl(serverUrl)}?action=ping`, {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) return { ok: false };
    const data = await res.json();
    if (data && data.ok && data.app === 'ajanda') {
      return { ok: true, requiresAuth: Boolean(data.requiresAuth) };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}

export async function loginToServer(
  serverUrl: string,
  password: string
): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
  try {
    const res = await fetch(`${resolveApiUrl(serverUrl)}?action=login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.ok && typeof data.token === 'string') {
      return { ok: true, token: data.token };
    }
    return { ok: false, error: data?.error || `Bağlantı hatası (${res.status})` };
  } catch {
    return { ok: false, error: 'Sunucuya ulaşılamadı. Adresi ve internet bağlantısını kontrol et.' };
  }
}

export async function fetchServerMeta(
  config: SyncConfig
): Promise<{ ok: true; rev: number; updatedAt: string } | { ok: false; authError?: boolean }> {
  try {
    const res = await fetch(`${resolveApiUrl(config.serverUrl)}?action=meta`, {
      method: 'GET',
      headers: { 'X-Ajanda-Token': config.token },
      cache: 'no-store',
    });
    if (res.status === 401) return { ok: false, authError: true };
    if (!res.ok) return { ok: false };
    const data = await res.json();
    if (data?.ok) {
      return { ok: true, rev: Number(data.rev || 0), updatedAt: String(data.updatedAt || '') };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}

export async function pullFromServer(
  config: SyncConfig
): Promise<
  | { ok: true; rev: number; data: PersistedAgendaData }
  | { ok: false; authError?: boolean }
> {
  try {
    const res = await fetch(`${resolveApiUrl(config.serverUrl)}?action=pull`, {
      method: 'GET',
      headers: { 'X-Ajanda-Token': config.token },
      cache: 'no-store',
    });
    if (res.status === 401) return { ok: false, authError: true };
    if (!res.ok) return { ok: false };
    const json = await res.json();
    if (json?.ok && json.data) {
      return { ok: true, rev: Number(json.rev || 0), data: json.data as PersistedAgendaData };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}

export async function pushAndMergeWithServer(
  config: SyncConfig,
  payload: PersistedAgendaData & { replaceAll?: boolean }
): Promise<
  | { ok: true; rev: number; data: PersistedAgendaData }
  | { ok: false; authError?: boolean }
> {
  try {
    const res = await fetch(`${resolveApiUrl(config.serverUrl)}?action=sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Ajanda-Token': config.token,
      },
      body: JSON.stringify(payload),
    });
    if (res.status === 401) return { ok: false, authError: true };
    if (!res.ok) return { ok: false };
    const json = await res.json();
    if (json?.ok && json.data) {
      return { ok: true, rev: Number(json.rev || 0), data: json.data as PersistedAgendaData };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}

function getRecordTs(rec: { updatedAt?: string; completedAt?: string | null; createdAt?: string }): string {
  return rec.updatedAt || rec.completedAt || rec.createdAt || '1970-01-01T00:00:00.000Z';
}

export function mergeTombstones(
  a: Record<string, string>,
  b: Record<string, string>
): Record<string, string> {
  const out: Record<string, string> = { ...a };
  for (const [id, ts] of Object.entries(b)) {
    if (!out[id] || ts > out[id]) {
      out[id] = ts;
    }
  }
  return out;
}

export function mergeAgendaLists<
  T extends { id: string; updatedAt?: string; completedAt?: string | null; createdAt?: string }
>(localList: T[], remoteList: T[], deletedMap: Record<string, string>): T[] {
  const byId = new Map<string, T>();
  for (const r of remoteList) byId.set(r.id, r);
  for (const l of localList) {
    const existing = byId.get(l.id);
    if (!existing || getRecordTs(l) >= getRecordTs(existing)) {
      byId.set(l.id, l);
    }
  }
  const merged: T[] = [];
  for (const [id, rec] of byId.entries()) {
    const delTs = deletedMap[id];
    if (delTs && delTs >= getRecordTs(rec)) continue;
    merged.push(rec);
  }
  return merged;
}

export function filterOutSampleItems(items: AgendaItem[]): AgendaItem[] {
  return items.filter((i) => !i.id.startsWith('sample-'));
}

export function ensureCategoryFallback(cats: Category[], defaults: Category[]): Category[] {
  return cats.length > 0 ? cats : defaults;
}
