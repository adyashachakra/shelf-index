// Dates shown to visitors: in the visitor's own time zone, with the zone name ("17 Dec 2026, 10:37 PM EST").
// Formatting happens in the browser (components/site/LocalTime.tsx), so a printed PDF uses the time zone of
// whoever downloads it. The exact UTC time is shown only in the method section (formatDateTime in parts.tsx).

export const RETENTION_DAYS = 7;

/** "17 Dec 2026, 10:37 PM EST" in the given zone (the runtime's own zone when none is given). Empty for a bad date. */
export function formatLocal(iso: string, timeZone?: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone }).format(d);
  const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZoneName: 'short', timeZone }).format(d);
  return `${date}, ${time}`;
}

/** The same in UTC: what the server renders before the browser knows the visitor's zone. */
export function formatUtc(iso: string): string {
  return formatLocal(iso, 'UTC');
}

/** When a report stops being kept: its creation time plus the retention period. Null for a bad date. */
export function keptUntilIso(createdAt: string): string | null {
  const t = Date.parse(createdAt);
  return Number.isNaN(t) ? null : new Date(t + RETENTION_DAYS * 86_400_000).toISOString();
}
