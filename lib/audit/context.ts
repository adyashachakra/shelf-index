import 'server-only';
import { sharedKeys } from '../cache/keys';
import { cmd, getString } from '../clients/redis';
import { GeminiError, generateJson, type GenerateRequest, type GenerateResult, type RequestGate } from '../clients/gemini';
import { TavilyError, tavilySearch, type TavilyResult, type TavilySearchParams } from '../clients/tavily';
import { config, GEMINI_AUDIT_REQUEST_CEILING, USER_MESSAGES } from '../config';
import { saveSection } from '../cache/jobs';
import { logEvent } from '../log';
import { monthKey } from '../quota/dates';
import { acquireGeminiSlot, markGeminiDailyExhausted, noteGeminiCooldown } from '../quota/gemini-limiter';
import { recordOverage, spendCredits, unspendCredits } from '../quota/reservations';
import type { SearchLogEntry, WarningCode } from '../types';
import type { JobData, JobMeta, SectionName, StageId } from './job';

// Signals a stage can raise to hand control back to the browser.

/** "Not yet": ask the browser to call again after a short wait (rate limits, transient errors). */
export class WaitSignal extends Error {
  seconds: number;
  reason: string;
  constructor(seconds: number, reason: string) {
    super(reason);
    this.name = 'WaitSignal';
    this.seconds = seconds;
    this.reason = reason;
  }
}

/** Gemini's free daily quota is used up: the audit keeps its progress and resumes after the reset. */
export class PauseSignal extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PauseSignal';
  }
}

/** The audit cannot continue. The message is shown to the visitor. */
export class StopSignal extends Error {
  code: 'setup' | 'monthly' | 'no_answers' | 'error' | 'identity';
  constructor(code: 'setup' | 'monthly' | 'no_answers' | 'error' | 'identity', message: string) {
    super(message);
    this.name = 'StopSignal';
    this.code = code;
  }
}

/**
 * The audit store (Redis) could not be used to approve a Gemini request, so the request was NOT sent and
 * no request slot was consumed. This is an infrastructure failure, not a Gemini limit: it sets no
 * cooldown, no provider-daily marker, no step attempt and no warning, and the stage is neither failed nor
 * counted as an error. "quota" means the store itself reported that its free request limit is used up.
 */
export class StorageSignal extends Error {
  reason: 'quota' | 'unavailable';
  constructor(reason: 'quota' | 'unavailable') {
    super(reason === 'quota' ? USER_MESSAGES.storageQuota : USER_MESSAGES.storage);
    this.name = 'StorageSignal';
    this.reason = reason;
  }
}

export const MAX_STEP_ATTEMPTS = 3;

/**
 * Raised by the gate when this audit has already sent its limit of Gemini requests. It never leaves
 * `ctx.gemini`, which turns it into "no result" (the same null an exhausted step returns), so every stage
 * degrades through its own existing "unavailable" path.
 */
class CeilingSignal extends Error {
  constructor() {
    super('This audit reached its limit on Gemini requests.');
    this.name = 'CeilingSignal';
  }
}

/** Record that a Gemini step ended without a usable answer (all attempts used, or the answer was blocked). */
function recordStepFailure(meta: JobMeta, stepKey: string): void {
  const failed = (meta.geminiStepsFailed ??= []);
  if (!failed.includes(stepKey)) failed.push(stepKey);
}

/** Record, once, that this audit was refused further Gemini requests. Nothing is sent after this. */
function reachCeiling(meta: JobMeta, stepKey: string, requests: number): void {
  if (meta.geminiCeilingReached) return;
  meta.geminiCeilingReached = true;
  logEvent('gemini_ceiling_reached', { step: stepKey, requests, ceiling: GEMINI_AUDIT_REQUEST_CEILING });
}

/** Ask the atomic gate before EVERY outbound Gemini request of this audit, and record how each ended. */
function makeGate(meta: JobMeta, stepKey: string): RequestGate {
  const ledger = () => (meta.geminiLedger ??= { started: 0, steps: {}, outcomes: {} });
  return {
    async beforeRequest() {
      const slot = await acquireGeminiSlot(meta.id, GEMINI_AUDIT_REQUEST_CEILING);
      if (slot.ok) {
        // The Redis audit counter is the durable count; the in-memory value mirrors it.
        meta.geminiRequests = slot.auditCount;
        const l = ledger();
        l.started = slot.auditCount;
        l.steps[stepKey] = (l.steps[stepKey] ?? 0) + 1;
        return;
      }
      switch (slot.kind) {
        case 'daily':
          throw new PauseSignal(USER_MESSAGES.geminiDaily);
        case 'wait':
          throw new WaitSignal(slot.seconds, slot.reason);
        case 'storage':
          logEvent('gemini_slot_storage_error', { reason: slot.reason, step: stepKey });
          throw new StorageSignal(slot.reason);
        case 'ceiling':
          // Refused by the atomic gate: nothing was sent and nothing was counted. The Redis counter is the truth.
          meta.geminiRequests = Math.max(meta.geminiRequests, slot.auditCount);
          throw new CeilingSignal();
      }
    },
    afterRequest(outcome) {
      const l = ledger();
      l.outcomes[outcome] = (l.outcomes[outcome] ?? 0) + 1;
    },
  };
}

/** Shared by every environment: Preview and Production spend the same Tavily account (lib/cache/keys.ts). */
function tavilyExhaustedKey(now: Date = new Date()): string {
  return sharedKeys.tavilyExhausted(monthKey(config.quotaTimezone(), now));
}
export async function markTavilyExhausted(): Promise<void> {
  await cmd('SET', tavilyExhaustedKey(), '1', 'EX', 35 * 24 * 60 * 60);
}
export async function isTavilyExhausted(): Promise<boolean> {
  return (await getString(tavilyExhaustedKey())) !== null;
}

export interface SearchOutcome {
  results: TavilyResult[];
  /** The methodology log entry for this search; stages fill in how many results they kept. */
  entry: SearchLogEntry;
}

export interface StageContext {
  meta: JobMeta;
  data: JobData;
  timeLeft(): number;
  /** Persist one finished step. */
  save<K extends SectionName>(section: K, value: JobData[K] | null): Promise<void>;
  note(stage: StageId, text: string): void;
  /**
   * Record a limitation the reader should know about. `code` says what kind it is, so the report can tell a failed
   * stage from a skipped optional source or an informational note (lib/report/audit-notice.ts).
   */
  warn(text: string, code: WarningCode): void;
  /**
   * One Gemini call with pacing and error handling. Returns null when the step failed
   * MAX_STEP_ATTEMPTS times, or when this audit has reached its Gemini request limit (the caller then
   * degrades gracefully; `meta.geminiCeilingReached` tells the two apart). Throws WaitSignal,
   * PauseSignal or StopSignal for rate limits, daily quota and setup problems, and StorageSignal when the
   * audit store cannot approve a request (nothing is sent).
   */
  gemini<T>(options: GenerateRequest<T>, stepKey: string): Promise<GenerateResult<T> | null>;
  /**
   * One Tavily search, paid for from this audit's reservation. Returns null when the search is
   * unavailable or the audit's credit allowance is used (the caller continues without it).
   */
  search(purpose: string, scope: string, params: TavilySearchParams): Promise<SearchOutcome | null>;
}

export function createContext(meta: JobMeta, data: JobData, deadline: number): StageContext {
  return {
    meta,
    data,
    timeLeft: () => deadline - Date.now(),

    async save(section, value) {
      (data as Record<string, unknown>)[section] = value;
      await saveSection(meta.id, section, value);
    },

    note(stage, text) {
      meta.notes[stage] = text;
    },

    warn(text, code) {
      if (!meta.warnings.includes(text)) meta.warnings.push(text);
      const notices = (meta.notices ??= []);
      if (!notices.some((n) => n.code === code && n.text === text)) notices.push({ code, text });
    },

    async gemini(options, stepKey) {
      const attempts = meta.attempts[stepKey] ?? 0;
      if (attempts >= MAX_STEP_ATTEMPTS) {
        recordStepFailure(meta, stepKey);
        return null;
      }
      // Once this audit has sent its limit, no further Gemini request is made: not even a Redis call to ask.
      // (meta.geminiRequests only ever mirrors the Redis audit counter, so it is never ahead of it; if it is
      // behind, the gate below is the authority.)
      if (meta.geminiCeilingReached) return null;
      if (meta.geminiRequests >= GEMINI_AUDIT_REQUEST_CEILING) {
        reachCeiling(meta, stepKey, meta.geminiRequests);
        return null;
      }

      try {
        // The gate runs inside generateJson, before every outbound request (retries included).
        return await generateJson({ ...options, gate: makeGate(meta, stepKey) });
      } catch (err) {
        if (err instanceof CeilingSignal) {
          reachCeiling(meta, stepKey, meta.geminiRequests);
          return null;
        }
        if (!(err instanceof GeminiError)) throw err;
        switch (err.kind) {
          case 'rate_limit': {
            const seconds = Math.min(90, Math.ceil(err.retryAfterSeconds ?? 20));
            await noteGeminiCooldown(seconds);
            throw new WaitSignal(seconds, 'Gemini asked us to slow down');
          }
          case 'daily_quota':
            await markGeminiDailyExhausted();
            throw new PauseSignal(USER_MESSAGES.geminiDaily);
          case 'auth':
          case 'model_not_found':
          case 'bad_request':
            logEvent('gemini_setup_problem', { kind: err.kind, step: stepKey });
            throw new StopSignal('setup', `${USER_MESSAGES.setup} (Gemini: ${err.message}.)`);
          case 'blocked':
            meta.attempts[stepKey] = MAX_STEP_ATTEMPTS;
            recordStepFailure(meta, stepKey);
            return null;
          default: {
            // unavailable, timeout, network, invalid_output: retry on the next call, up to the limit
            meta.attempts[stepKey] = attempts + 1;
            if (attempts + 1 >= MAX_STEP_ATTEMPTS) {
              recordStepFailure(meta, stepKey);
              return null;
            }
            throw new WaitSignal(err.kind === 'unavailable' ? 8 : 2, 'Retrying a Gemini request');
          }
        }
      }
    },

    async search(purpose, scope, params) {
      const entry: SearchLogEntry = { purpose, query: params.query, scope, results: 0, kept: 0, credits: 0, ok: false };
      const reserved = await spendCredits(meta.id, 1);
      if (!reserved) {
        entry.note = "Skipped: this audit's credit allowance was already used.";
        meta.searches.push(entry);
        return null;
      }
      try {
        const { results, creditsCharged } = await tavilySearch(params);
        const charged = creditsCharged !== null && creditsCharged > 0 ? creditsCharged : 1;
        if (charged > 1) await recordOverage(meta.id, meta.keys.month, charged - 1);
        meta.creditsSpent += charged;
        entry.results = results.length;
        entry.credits = charged;
        entry.ok = true;
        meta.searches.push(entry);
        return { results, entry };
      } catch (err) {
        if (!(err instanceof TavilyError)) throw err;
        if (err.notCharged) {
          await unspendCredits(meta.id, 1);
        } else {
          meta.creditsSpent += 1;
          entry.credits = 1;
        }
        entry.note = err.message;
        meta.searches.push(entry);
        if (err.kind === 'quota') {
          await markTavilyExhausted();
          throw new StopSignal('monthly', USER_MESSAGES.monthlyLimit);
        }
        if (err.kind === 'auth') throw new StopSignal('setup', `${USER_MESSAGES.setup} (Tavily: ${err.message}.)`);
        return null;
      }
    },
  };
}
