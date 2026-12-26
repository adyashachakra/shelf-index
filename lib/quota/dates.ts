// Calendar helpers for quota keys. The "day" for limits follows QUOTA_TIMEZONE
// (default Pacific time, which is when Gemini's and YouTube's daily quotas reset).

function parts(timeZone: string, now: Date): { year: number; month: number; day: number } {
  let formatted: string;
  try {
    formatted = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  } catch {
    formatted = now.toISOString().slice(0, 10); // unknown time zone: fall back to UTC
  }
  const [year, month, day] = formatted.split('-').map((p) => Number.parseInt(p, 10));
  return { year, month, day };
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** e.g. "2026-11-14" */
export function dayKey(timeZone: string, now: Date = new Date()): string {
  const p = parts(timeZone, now);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** e.g. "2026-11" */
export function monthKey(timeZone: string, now: Date = new Date()): string {
  const p = parts(timeZone, now);
  return `${p.year}-${pad(p.month)}`;
}

/** Days remaining in the current month, counting today. */
export function daysLeftInMonth(timeZone: string, now: Date = new Date()): number {
  const p = parts(timeZone, now);
  return Math.max(1, daysInMonth(timeZone, now) - p.day + 1);
}

/** How many days the current month has in `timeZone`. */
export function daysInMonth(timeZone: string, now: Date = new Date()): number {
  const p = parts(timeZone, now);
  return new Date(Date.UTC(p.year, p.month, 0)).getUTCDate();
}

/** The moment the next quota month starts: midnight on the 1st in `timeZone`. */
export function nextMonthReset(timeZone: string, now: Date = new Date()): Date {
  const p = parts(timeZone, now);
  const midnightAsUtc = Date.UTC(p.year, p.month, 1);
  let guess = midnightAsUtc;
  for (let i = 0; i < 2; i++) guess = midnightAsUtc - zoneOffsetMs(timeZone, new Date(guess));
  return new Date(guess);
}

/**
 * The moment the next quota day starts: the coming midnight in `timeZone` (UTC if the zone is unknown, as above).
 * Worked out from the zone's offset at that midnight, so it stays right across daylight-saving changes.
 */
export function nextQuotaReset(timeZone: string, now: Date = new Date()): Date {
  const p = parts(timeZone, now);
  const midnightAsUtc = Date.UTC(p.year, p.month - 1, p.day + 1);
  let guess = midnightAsUtc;
  for (let i = 0; i < 2; i++) guess = midnightAsUtc - zoneOffsetMs(timeZone, new Date(guess));
  return new Date(guess);
}

/** How far the zone's wall clock is ahead of UTC at `at`, in milliseconds (0 for an unknown zone). */
function zoneOffsetMs(timeZone: string, at: Date): number {
  try {
    const f = Object.fromEntries(
      new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
        .formatToParts(at)
        .map((x) => [x.type, Number(x.value)]),
    );
    return Date.UTC(f.year, f.month - 1, f.day, f.hour, f.minute, f.second) - Math.floor(at.getTime() / 1000) * 1000;
  } catch {
    return 0;
  }
}
