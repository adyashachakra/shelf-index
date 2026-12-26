// "My audits": a browser-local list of audits started or opened on this device.
//
// There are no accounts, so this is kept in localStorage only. It holds the report id (which is
// already in the report's URL) and what is needed to show it in a list: brand, category and dates.
// The list itself is not sent anywhere (checkAudit asks this site's server about one report id at a time),
// it does not sync across devices, and clearing browser data removes it.
// Reports themselves are still deleted from the server after the normal retention period.

export const HISTORY_KEY = 'si:history:v1';
export const HISTORY_LIMIT = 30;
export const RETENTION_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;

export interface HistoryEntry {
  id: string;
  brand: string;
  category: string;
  /** When this device started or first opened the audit (ISO). */
  addedAt: string;
  /** When the report was generated (ISO), once known. Reports are kept for RETENTION_DAYS after this. */
  reportCreatedAt?: string;
}

export type HistoryState = 'available' | 'running' | 'stopped' | 'expired' | 'unknown';

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function isEntry(value: unknown): value is HistoryEntry {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.id === 'string' && /^[a-z0-9]{16,40}$/.test(v.id) && typeof v.brand === 'string' && typeof v.category === 'string' && typeof v.addedAt === 'string';
}

export function readHistory(): HistoryEntry[] {
  const store = storage();
  if (!store) return [];
  try {
    const parsed: unknown = JSON.parse(store.getItem(HISTORY_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isEntry) : [];
  } catch {
    return [];
  }
}

function write(entries: HistoryEntry[]): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(HISTORY_KEY, JSON.stringify(entries.slice(0, HISTORY_LIMIT)));
  } catch {
    // Storage full or blocked: history is a convenience, so the audit carries on without it.
  }
}

/** Add an audit, or update what is known about it. Newest first; ids are unique. */
export function rememberAudit(entry: { id: string; brand: string; category: string; reportCreatedAt?: string }): void {
  const all = readHistory();
  const existing = all.find((e) => e.id === entry.id);
  const merged: HistoryEntry = {
    id: entry.id,
    brand: entry.brand.slice(0, 80),
    category: entry.category.slice(0, 80),
    addedAt: existing?.addedAt ?? new Date().toISOString(),
    reportCreatedAt: entry.reportCreatedAt ?? existing?.reportCreatedAt,
  };
  write([merged, ...all.filter((e) => e.id !== entry.id)]);
}

export function forgetAudit(id: string): void {
  write(readHistory().filter((e) => e.id !== id));
}

export function clearHistory(): void {
  const store = storage();
  try {
    store?.removeItem(HISTORY_KEY);
  } catch {
    // ignore
  }
}

/** The date after which the report is expected to have been deleted, if the report date is known. */
export function expectedExpiry(entry: HistoryEntry): Date | null {
  const base = entry.reportCreatedAt ?? null;
  if (!base) return null;
  const t = Date.parse(base);
  return Number.isNaN(t) ? null : new Date(t + RETENTION_DAYS * DAY);
}

/** Expired by the clock alone, without asking the server. */
export function pastRetention(entry: HistoryEntry, now = Date.now()): boolean {
  const expiry = expectedExpiry(entry);
  if (expiry) return expiry.getTime() <= now;
  // Never saw the finished report: an audit older than the retention period plus a day cannot still be there.
  return Date.parse(entry.addedAt) + (RETENTION_DAYS + 1) * DAY <= now;
}

/** Ask the existing status route whether the report is still there. */
export async function checkAudit(id: string): Promise<HistoryState> {
  try {
    const response = await fetch(`/api/audits/${id}`, { cache: 'no-store' });
    if (response.status === 404) return 'expired';
    if (!response.ok) return 'unknown';
    const body = (await response.json()) as { status?: string };
    if (body.status === 'complete') return 'available';
    if (body.status === 'failed' || body.status === 'identity_failed') return 'stopped';
    return 'running';
  } catch {
    return 'unknown';
  }
}
