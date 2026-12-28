import 'server-only';
import { brandNotRecognised } from '../../evidence/identity';
import { asHypothesis, overclaims, stripSourceCounts, withoutOverclaim, withoutSourceCounts } from '../../evidence/overclaim';
import { normalizeForMatch } from '../../evidence/quotes';
import { computeCore } from '../../report/core';
import { buildDigest, buildEvidenceIndex, describeEvidenceBase, diagnosisFor, siteStatements } from '../../report/digest';
import { listNamesBrand, voiceGapFix } from '../../report/diagnosis';
import { sourceTally } from '../../report/sources';
import type { Core } from '../../report/core';
import type { EvidenceItem, FixItem, Metric, VisibilityDiagnosis } from '../../types';
import type { StageContext } from '../context';
import { readablePages } from '../evidence-builders';
import type { JobData, JobMeta, SynthesisData } from '../job';
import { fixesPrompt, synthesisPrompt, type FixesContext } from '../prompts';

/** A fix must rest on at least this many independent sources (lib/report/sources.ts). Gemini answers do not count. */
export const MIN_FIX_SOURCES = 2;

const FINDINGS = ['AI visibility', 'Perception', 'Content gap', 'Competitors'] as const;

/**
 * Every item a fix may cite that counts as a source, under the one source rule. Gemini answers (G ids) and its brand
 * description (GP) are not evidence items, so they never count. All pages of the brand's own site share one address
 * here, so together they count as one source.
 */
export function fixSourceItems(data: JobData, core: Core): EvidenceItem[] {
  const siteHost = data.site?.domain ? `https://${data.site.domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '')}/` : 'https://brand-site.invalid/';
  return [
    ...core.items,
    ...(data.claims?.sources ?? []),
    ...(data.lists?.items ?? []),
    ...readablePages(data.site?.pages ?? []).map((p) => ({ id: p.id, kind: 'site_page' as const, url: siteHost, domain: data.site?.domain ?? '', title: p.title, text: '', sourceUrl: siteHost })),
  ];
}

/** True when the evidence behind a fix comes from two or more independent sources. */
export function restsOnTwoSources(ids: string[], items: EvidenceItem[]): boolean {
  return sourceTally(ids, items).sources >= MIN_FIX_SOURCES;
}

function metricLine(metric: Metric): string {
  if (metric.status === 'scored') return `scored ${metric.score} of 100 (${metric.confidence} confidence)`;
  if (metric.status === 'not_recognised') return 'not shown: the brand was not recognised in this category';
  return `insufficient data: ${metric.reason}`;
}

/** The four headline findings a fix can answer, in words, for the fixes request. */
function headlineFindings(data: JobData, core: Core): FixesContext['headlineFindings'] {
  const names = data.competitors?.names ?? [];
  return [
    { finding: 'AI visibility', summary: `Gemini API recommendation visibility ${metricLine(core.visibility.metric)}` },
    { finding: 'Perception', summary: `Audience perception ${metricLine(core.perception.metric)}` },
    { finding: 'Content gap', summary: `Content gap severity (higher is worse) ${metricLine(core.contentGap.metric)}` },
    { finding: 'Competitors', summary: names.length ? `Rivals compared: ${names.join(', ')}` : 'No rivals were named often enough to compare' },
  ];
}

/**
 * Format 12: when no fix answers AI visibility and the "best of" list check found the brand missing from list pages on
 * two or more different sites, one fix is written in code from that check (no Gemini request).
 */
export function listCoverageFix(brand: string, diagnosis: VisibilityDiagnosis | null, lists: JobData['lists']): Omit<FixItem, 'priority' | 'evidenceBase'> | null {
  const reason = diagnosis?.reasons.find((r) => r.id === 'best_of_lists');
  const check = diagnosis?.listCheck;
  if (!reason || !check || !lists) return null;
  const pages = lists.items.filter((item) => reason.evidenceIds.includes(item.id));
  const naming = pages.filter((p) => listNamesBrand(p, brand)).length;
  // The brand must be missing from list pages on two or more different sites, and missing from most pages found.
  const site = (d: string) => d.toLowerCase().replace(/^www\./, '');
  const missingSites = new Set(pages.filter((p) => !listNamesBrand(p, brand)).map((p) => site(p.domain)));
  if (missingSites.size < 2 || naming * 2 >= pages.length) return null;
  return {
    action: `Seek coverage in the third-party lists that show up for '${check.query}': ${brand} appears in ${naming} of the ${pages.length} pages found.`,
    why: `A search for '${check.query}' found ${pages.length} "best of" pages, and ${naming === 0 ? 'none of them names' : `only ${naming} of them ${naming === 1 ? 'names' : 'name'}`} ${brand}.`,
    effort: 'Medium',
    expectedImpact: asHypothesis('If more of these lists name the brand, Gemini may name it more often in a later audit.'),
    evidenceIds: pages.map((p) => p.id),
    finding: 'AI visibility',
    where: 'Third-party publications and retailers that publish "best of" lists',
    metric: 'How many of the "best of" pages found name the brand',
    nextAuditCheck: 'The next audit repeats the same list search and counts the pages that name the brand.',
  };
}

/** The checked fields of one model-written fix that a format 12 report shows; anything that overclaims is dropped. */
function strategistFields(fix: { finding?: (typeof FINDINGS)[number]; where: string; metric: string; next_audit_check: string }): Partial<FixItem> {
  const clean = (text: string) => withoutOverclaim(withoutSourceCounts(text), '').trim();
  const where = clean(fix.where);
  const metric = clean(fix.metric);
  const nextAuditCheck = clean(fix.next_audit_check);
  return {
    ...(fix.finding && FINDINGS.includes(fix.finding) ? { finding: fix.finding } : {}),
    ...(where ? { where } : {}),
    ...(metric ? { metric } : {}),
    ...(nextAuditCheck ? { nextAuditCheck } : {}),
  };
}

/** Exported for tests: the inputs the fixes request receives besides the digest. */
export function fixesContext(meta: JobMeta, data: JobData, core: Core): { context: FixesContext; diagnosis: VisibilityDiagnosis | null } {
  const diagnosis = diagnosisFor(meta, data, core);
  return {
    diagnosis,
    context: {
      headlineFindings: headlineFindings(data, core),
      diagnosis: (diagnosis?.reasons ?? []).map((r) => ({ reason: r.id, hypothesis: r.text, evidence_ids: r.evidenceIds })),
    },
  };
}

function unique(ids: string[]): string[] {
  return [...new Set(ids)];
}

/**
 * Stage 10: Gemini compares the three bodies of evidence and proposes disagreements, patterns
 * and fixes. The traceability rule is enforced here in code: every item must cite evidence ids
 * that exist in this audit, from the right sides of the comparison. Anything that cannot be
 * connected to real evidence is discarded, never patched up.
 */
export async function runSynthesis(ctx: StageContext): Promise<'done' | 'continue'> {
  const { meta, data } = ctx;
  if (data.synthesis?.phase === 'done') return 'done';

  const core = computeCore(meta, data);
  const index = buildEvidenceIndex(data, core);
  const digest = buildDigest(meta, data, core);

  // A brand Gemini did not recognise, with no verified audience or website evidence about it, leaves nothing for a
  // comparison or a recommendation to rest on. The two requests are not made (so none is spent), and nothing is invented.
  if (brandNotRecognised(data.identity) && core.items.length === 0 && readablePages(data.site?.pages ?? []).length === 0) {
    await ctx.save('synthesis', { phase: 'done', insightsAvailable: false, disagreements: [], insights: [], fixesAvailable: false, fixes: [] });
    ctx.note('synthesis', 'Skipped: no verified evidence about the brand');
    return 'done';
  }

  let state: SynthesisData;
  if (!data.synthesis) {
    if (ctx.timeLeft() < 25_000) return 'continue';
    state = { phase: 'insights', insightsAvailable: false, disagreements: [], insights: [], fixesAvailable: false, fixes: [] };
    const result = await ctx.gemini(synthesisPrompt(meta.brand, meta.categoryLabel, digest), 'synthesis');
    if (result === null) {
      ctx.warn("The point-by-point comparison of Gemini's view and the audience's view could not be generated.", 'comparison_unavailable');
    } else {
      state.insightsAvailable = true;
      for (const d of result.data.disagreements) {
        const audience = unique(d.audience_evidence_ids).filter((id) => index.family(id) === 'audience');
        const gemini = unique(d.gemini_evidence_ids).filter((id) => index.family(id) === 'gemini');
        if (audience.length === 0 || gemini.length === 0) continue;
        const sourceCount = index.audienceSources(audience);
        state.disagreements.push({
          title: withoutOverclaim(d.title, 'A point where customers and Gemini differ'),
          kind: d.kind,
          // Wording that states a cause, generalises or promises an outcome is replaced, not shown.
          audienceSays: withoutOverclaim(stripSourceCounts(d.audience_says), "The summary written for this point claimed more than the evidence shows, so it is not displayed. The customers' own words are in the evidence linked here."),
          geminiSays: d.gemini_says,
          implication: withoutOverclaim(stripSourceCounts(d.implication), ''),
          audienceEvidenceIds: audience,
          geminiEvidenceIds: gemini,
          audienceSourceCount: sourceCount,
        });
      }
      for (const insight of result.data.insights) {
        // Only one pattern is still read from this list. The product-range pattern is counted in
        // code from Gemini's own product list, and positioning is handled statement by statement below.
        if (insight.pattern !== 'complaint_as_fact') continue;
        const ids = unique(insight.evidence_ids).filter((id) => index.has(id));
        const families = new Set(ids.map((id) => index.family(id)));
        if (!families.has('gemini') || !families.has('audience')) continue;
        if (state.insights.some((i) => i.pattern === insight.pattern)) continue;
        state.insights.push({
          pattern: insight.pattern,
          observed: withoutOverclaim(stripSourceCounts(insight.observed), 'Gemini states as fact something that appears in the evidence only as individual customer complaints. See the evidence below.'),
          whyItMatters: withoutOverclaim(insight.why_it_matters, ''),
          implication: withoutOverclaim(insight.strategic_implication, ''),
          evidenceIds: ids,
        });
      }
      // Positioning against complaints: the model is asked about every complaint theme in turn.
      // A tension is recorded only when it names a real complaint theme and a real statement
      // that was verified on the brand's own site. How strong it is gets decided later, in code,
      // from the number of sources behind the complaint.
      const statements = siteStatements(core);
      for (const check of result.data.positioning_checks) {
        if (check.statement_id === '' || check.note === '') continue;
        const statement = statements.find((entry) => entry.id === check.statement_id);
        if (!statement) continue;
        const theme = core.perception.complaints.find((t) => normalizeForMatch(t.label) === normalizeForMatch(check.complaint));
        if (!theme) continue;
        state.insights.push({
          pattern: 'positioning_contradiction',
          observed: withoutOverclaim(stripSourceCounts(check.note), "A statement on the brand's site and a customer complaint are about the same thing. See the evidence below."),
          whyItMatters: '',
          implication: '',
          evidenceIds: unique([statement.ref.pageId, ...theme.evidenceIds]),
          siteStatement: { statement: statement.statement, ref: statement.ref },
        });
        break;
      }
    }
    await ctx.save('synthesis', state);
  } else {
    state = data.synthesis;
  }

  if (ctx.timeLeft() < 22_000) return 'continue';
  // Format 12: the diagnosis and the four headline findings go to the same fixes request (no extra request).
  const { context, diagnosis } = fixesContext(meta, data, core);
  const result = await ctx.gemini(
    fixesPrompt(
      meta.brand,
      meta.categoryLabel,
      {
        ...digest,
        findings: {
          disagreements: state.disagreements.map((d) => ({ title: d.title, kind: d.kind, implication: d.implication, evidence_ids: [...d.audienceEvidenceIds, ...d.geminiEvidenceIds] })),
          observed_patterns: state.insights.map((i) => ({ pattern: i.pattern, observed: i.observed, evidence_ids: i.evidenceIds })),
        },
      },
      context,
    ),
    'fixes',
  );
  if (result === null) {
    ctx.warn('The fix list could not be generated for this audit.', 'fixes_unavailable');
  } else {
    state.fixesAvailable = true;
    const sourceItems = fixSourceItems(data, core);
    for (const fix of result.data.fixes) {
      if (state.fixes.length >= 5) break;
      const ids = unique(fix.evidence_ids).filter((id) => index.has(id));
      if (ids.length === 0) continue; // no traceable evidence, no recommendation
      // Format 12: a fix must rest on two or more independent sources, counted in code under the one source rule.
      if (!restsOnTwoSources(ids, sourceItems)) continue;
      // An action that itself asserts a cause, a brand-wide problem or a business result cannot
      // be reworded safely by code, so the whole recommendation is left out.
      if (overclaims(fix.action)) continue;
      const base = describeEvidenceBase(ids, index);
      state.fixes.push({
        action: fix.action,
        // "Why" may only describe the evidence. A cause or a business outcome is not evidence.
        // The count of sources is shown from the code's own count ("Rests on"), never from the model's.
        why: withoutOverclaim(withoutSourceCounts(fix.why), 'The explanation written for this recommendation claimed more than the evidence shows, so it is not displayed. Read the sources listed here before acting on it.'),
        priority: fix.priority,
        effort: fix.effort,
        // Shown only as a hypothesis, never as a result.
        expectedImpact: asHypothesis(withoutSourceCounts(fix.expected_impact)),
        evidenceIds: ids,
        evidenceBase: base,
        ...strategistFields(fix),
      });
    }
    // Format 12: AI visibility needs a fix or an evidence-based reason. When no model fix answers it and the list check
    // supports one, it is written in code, after the model's fixes.
    if (!state.fixes.some((f) => f.finding === 'AI visibility')) {
      const listFix = listCoverageFix(meta.brand, diagnosis, data.lists);
      if (listFix) {
        // At most 5 fixes are shown: the list fix takes the place of the lowest-priority model fix if needed.
        if (state.fixes.length >= 5) state.fixes = [...state.fixes].sort((a, b) => a.priority - b.priority).slice(0, 4);
        const priority = Math.min(5, Math.max(0, ...state.fixes.map((f) => f.priority)) + 1);
        state.fixes.push({ ...listFix, priority, evidenceBase: describeEvidenceBase(listFix.evidenceIds, index) });
      }
    }
  }
  // Format 13: a strong gap between publications and customers becomes a fix when two independent sources back it,
  // unless a fix already answers perception with the same evidence (Adyasha Chakra, 26 Dec 2026).
  if (state.fixesAvailable) {
    const gapFix = voiceGapFix(meta.brand, core.perception.detail, fixSourceItems(data, core));
    const gapIds = new Set(gapFix?.evidenceIds ?? []);
    const voices = core.perception.detail.voiceIds;
    // Already answered: a fix on perception that cites opinions from both voices.
    const answered = state.fixes.some((f) => f.action === gapFix?.action || (f.finding === 'Perception' && voices && f.evidenceIds.some((id) => voices.customer.includes(id)) && f.evidenceIds.some((id) => voices.publication.includes(id))));
    if (gapFix && gapIds.size > 0 && !answered) {
      // At most 5 fixes: the lowest-priority model fix makes way, never the list fix written in code above.
      if (state.fixes.length >= 5) {
        const listAction = listCoverageFix(meta.brand, diagnosis, data.lists)?.action;
        const ordered = [...state.fixes].sort((a, b) => a.priority - b.priority);
        const drop = [...ordered].reverse().find((f) => f.action !== listAction) ?? ordered[ordered.length - 1];
        state.fixes = ordered.filter((f) => f !== drop);
      }
      const priority = Math.min(5, Math.max(0, ...state.fixes.map((f) => f.priority)) + 1);
      state.fixes.push({ ...gapFix, priority, evidenceBase: describeEvidenceBase(gapFix.evidenceIds, index) });
    }
  }
  state.phase = 'done';
  await ctx.save('synthesis', state);
  ctx.note('synthesis', `${state.disagreements.length} disagreement${state.disagreements.length === 1 ? '' : 's'}, ${state.fixes.length} evidence-backed fix${state.fixes.length === 1 ? '' : 'es'}`);
  return 'done';
}
