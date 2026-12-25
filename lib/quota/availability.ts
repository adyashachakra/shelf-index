import 'server-only';
import { isTavilyExhausted } from '../audit/context';
import { envKeys } from '../cache/keys';
import { getNumber } from '../clients/redis';
import { config, GEMINI_REQUESTS_PER_AUDIT, quotaResetPhrase, TIER_CREDITS } from '../config';
import { dayKey, nextQuotaReset } from './dates';
import { hasDailyRoomForAudit } from './gemini-limiter';
import { allowedTiers, currentQuotaKeys } from './reservations';
import { visitorIds, visitorKeyProblem } from './visitor-id';

/**
 * Whether an audit could start today, for the counter above the audit form. It only READS the counters the start
 * route already keeps (lib/audit/pipeline.ts startAudit and the RESERVE script), in the same order and with the same
 * limits, and writes nothing. The start route stays the only real gate: this is a forecast for the visitor.
 *
 * blocked:
 *  - 'monthly': this month's research budget cannot cover even the smallest audit (startAudit's monthly_limit)
 *  - 'gemini':  Gemini's daily allowance has no room for an audit (startAudit's gemini_quota)
 *  - 'daily':   the site's audits for today are used up
 *  - 'visitor': this visitor has used their own audits for today
 */
export interface Availability {
  siteLimit: number;
  siteLeft: number;
  visitorLimit: number;
  visitorUsed: number;
  blocked: 'monthly' | 'gemini' | 'daily' | 'visitor' | null;
  /** When the daily counters start again (ISO), and the same in words, e.g. "after midnight Pacific time". */
  resetAt: string;
  resetPhrase: string;
}

export async function auditAvailability(ip: string, now: Date = new Date()): Promise<Availability | null> {
  if (visitorKeyProblem()) return null; // the start route cannot run either; show nothing rather than guess
  const tz = config.quotaTimezone();
  const day = dayKey(tz, now);
  const visitor = await visitorIds(day, ip);
  const keys = currentQuotaKeys(visitor.current, 'availability-check', now);
  const earlier = [...new Set(visitor.alsoCounts)].filter((h) => h !== visitor.current).map((h) => envKeys.visitor(day, h));
  const [siteUsed, ownUsed, monthUsed, ...earlierUsed] = await Promise.all([
    getNumber(keys.day),
    getNumber(keys.visitor),
    getNumber(keys.month),
    ...earlier.map((k) => getNumber(k)),
  ]);
  const siteLimit = config.dailyScanLimit();
  const visitorLimit = config.perVisitorDailyLimit();
  const visitorUsed = ownUsed + earlierUsed.reduce((a, b) => a + b, 0);
  const ceiling = config.tavilyMonthlyCeiling();
  const monthRoom = allowedTiers(monthUsed, now).some((tier) => monthUsed + TIER_CREDITS[tier] <= ceiling);

  let blocked: Availability['blocked'] = null;
  if ((await isTavilyExhausted()) || !monthRoom) blocked = 'monthly';
  else if (!(await hasDailyRoomForAudit(GEMINI_REQUESTS_PER_AUDIT, now))) blocked = 'gemini';
  else if (siteUsed >= siteLimit) blocked = 'daily';
  else if (visitorUsed >= visitorLimit) blocked = 'visitor';

  return {
    siteLimit,
    siteLeft: Math.max(0, siteLimit - siteUsed),
    visitorLimit,
    visitorUsed: Math.min(visitorUsed, visitorLimit),
    blocked,
    resetAt: nextQuotaReset(tz, now).toISOString(),
    resetPhrase: quotaResetPhrase(tz),
  };
}
