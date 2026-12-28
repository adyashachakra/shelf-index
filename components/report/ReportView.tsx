import Link from 'next/link';
import type { ReactNode } from 'react';
import { keptUntilIso } from '@/lib/report/dates';
import { audienceHeadline, competitiveHeadline, contrastLine, publicationsOnly, shareHeadline, voiceGap, voiceGapLine } from '@/lib/report/pages';
import { LocalTime } from '../site/LocalTime';
import { discoverability, opinionSplit } from '@/lib/report/visuals';
import type { Report } from '@/lib/types';
import { CopyLink } from '../site/CopyLink';
import { Status } from '../site/Status';
import { AiVisibility } from './AiVisibility';
import { AudiencePerception } from './AudiencePerception';
import { AuditNotice } from './AuditNotice';
import { BetweenTheLines } from './BetweenTheLines';
import { CompetitorComparison } from './CompetitorComparison';
import { ContentGaps } from './ContentGaps';
import { Discoverability, type DiscoverabilityItem } from './Discoverability';
import { Disconnect } from './Disconnect';
import { FixList } from './FixList';
import { ModuleTabs } from './ModuleTabs';
import { NamedByAi, type NamedRow } from './NamedByAi';
import { ScoreCards } from './ScoreCards';
import { forRender } from '@/lib/report/render-ready';
import { EvidenceRefs } from './parts';
import { SourcesAndMethod } from './SourcesAndMethod';
import { Box, DataTag, OpinionUnits, PerceptualMap, ShareOfVoice } from './visuals';

function Banners({ report }: { report: Report }) {
  return (
    <>
      {report.illustrative ? (
        <p className="ui mb-8 border border-clay bg-mark px-4 py-3 text-[0.98rem] font-semibold">
          Illustrative example. {report.brand} and every competitor, quote and number on this page are invented to show
          what a report looks like. This is not a real audit.
        </p>
      ) : null}

      {!report.illustrative && report.version < 6 ? (
        <p className="ui mb-8 border border-clay px-4 py-3 text-[0.95rem]">
          This report was saved before the latest changes to the audit rules. It is shown as it was produced, and nothing
          missing from it has been filled in. Later versions require an independent source for a price tier, check that
          evidence is about the product or question asked, treat experts who only helped make or test a product as
          different from experts who recommend it, show the product-range status, and treat a brand&apos;s own claims about
          effectiveness, suitability or expert recommendation as claims, never as a clear answer. An older report may lack
          some of these checks, and its content gap score may count items with no usable answer as not found. Run a new audit
          to see them.
        </p>
      ) : null}

      {!report.illustrative && report.version < 7 ? (
        <p className="ui mb-8 border border-clay px-4 py-3 text-[0.95rem]">
          This report was saved before audits checked whether the brand is recognised in the category chosen. If the
          brand and category do not match, parts of it may describe other businesses with a similar name. It is shown
          as it was produced. Run a new audit to have the check applied.
        </p>
      ) : null}

      {report.identity && report.identity.status !== 'recognised' ? (
        <div className="ui mb-8 border border-clay bg-mark px-4 py-3 text-[0.98rem]">
          <p className="font-semibold">
            {report.identity.status === 'domain_verified' ? 'Brand not recognised in this category.' : 'Brand identity was not checked.'}
          </p>
          <p className="mt-1">{report.identity.summary}</p>
        </div>
      ) : null}

      <AuditNotice report={report} />
    </>
  );
}

function ModuleHead({ cap, title, em, status }: { cap: string; title: string; em?: string; status: ReactNode }) {
  return (
    <header className="si-mhd">
      <p className="si-meta">
        <span>{cap}</span> {status}
      </p>
      <h2 className="si-h1">
        {title} {em ? <em>{em}</em> : null}
      </h2>
    </header>
  );
}

function discoverabilityItems(report: Report): DiscoverabilityItem[] {
  return discoverability(report).rows.map(({ item, state }) => ({
    id: item.id,
    text: item.text,
    source: item.source,
    state,
    url: item.url,
    quote: item.quote,
    note: item.relevanceNote,
    geminiNamedBrand: item.geminiNamedBrand,
  }));
}

function moduleSummaries(report: Report) {
  const v = report.visibility.detail;
  const d = discoverability(report);
  const o = opinionSplit(report);
  const observed = report.betweenTheLines.filter((c) => c.status === 'observed').length;
  return [
    { id: 'ai-visibility', name: 'AI visibility', line: v.counted ? `Named in ${v.appearances} of ${v.counted} counted questions` : 'No counted questions', status: <Status kind="part" note="Gemini only" /> },
    { id: 'product', name: 'Product discoverability', line: d.rows.length ? `${d.missing} of ${d.rows.length} buyer questions not found on the site` : 'Site not checked', status: <Status kind="live" /> },
    { id: 'audience', name: 'Audience', line: o.counted ? `${o.positive} of ${o.counted} counted opinions positive` : 'No opinions could be counted', status: <Status kind="live" /> },
    { id: 'competitor-map', name: 'Competitors', line: `${report.competitors.rows.filter((r) => !r.isAuditedBrand).length} brands compared`, status: <Status kind="live" /> },
    { id: 'opportunities', name: 'Opportunities', line: `${report.disconnect.disagreements.length} disagreements, ${observed} patterns observed`, status: <Status kind="live" /> },
    { id: 'actions', name: 'Actions', line: `${report.fixes.length} evidence-backed fixes`, status: <Status kind="live" /> },
    { id: 'search', name: 'Search and SEO', line: 'Not checked in this audit', status: <Status kind="plan" /> },
    { id: 'history', name: 'History', line: 'One audit so far. Later audits are not compared yet', status: <Status kind="plan" /> },
  ];
}

function Overview({ report }: { report: Report }) {
  const d = discoverability(report);
  return (
    <>
      <header className="si-mh">
        <p className="si-meta">
          Brand audit, {report.category.label}. <LocalTime iso={report.createdAt} />
        </p>
        <h1 className="si-h1">
          {report.brand}{' '}
          <em>What people say about {report.brand}, what Gemini says about it, and where the two part ways.</em>
        </h1>
        {contrastLine(report) ? <p className="si-headline mark">{contrastLine(report)}</p> : null}
      </header>

      <div className="mt-10">
        <ScoreCards report={report} />
      </div>

      <div className="si-grid12 mt-6">
        <Box className="s7" title="Who Gemini recommends" tag={<DataTag report={report} />}>
          <ShareOfVoice report={report} compact />
          <p className="si-key">
            <a href="#ai-visibility">Open AI visibility</a>
          </p>
        </Box>
        <Box className="s5" title="What counted opinions say" tag={<DataTag report={report} />}>
          <OpinionUnits report={report} compact />
          {voiceGapLine(report) ? (
            <p className="mt-3">
              {voiceGapLine(report)}
              <EvidenceRefs ids={[...(voiceGap(report.perception.detail)?.customerIds ?? []).slice(0, 2), ...(voiceGap(report.perception.detail)?.publicationIds ?? []).slice(0, 2)]} report={report} />
            </p>
          ) : null}
          <p className="si-key">
            <a href="#audience">Open Audience</a>
          </p>
        </Box>
        <Box className="s7" title="Seen by Gemini against liked by people" tag={<DataTag report={report} />}>
          <PerceptualMap report={report} compact />
          <p className="si-key">
            <a href="#competitor-map">Open Competitors</a>
          </p>
        </Box>
        <Box className="s5" title="Buyer questions on the brand's site" tag={<DataTag report={report} />}>
          {d.rows.length === 0 ? (
            <p className="si-empty">The brand&apos;s site was not checked in this audit.</p>
          ) : (
            <>
              <div className="si-shelf" aria-label={`${d.answered} answered, ${d.partial} touched on, ${d.missing} not found`}>
                {d.rows.map(({ item, state }) => (
                  <span key={item.id} className={`si-shelf-slot is-${state}`} title={item.text} />
                ))}
              </div>
              <p className="si-big">
                {d.missing} <span>of {d.rows.length} not found</span>
              </p>
              <p className="si-key">
                {d.answered} answered, {d.partial} touched on, in {report.contentGap.detail.pagesRead} pages read. <a href="#product">Open Product discoverability</a>
              </p>
            </>
          )}
        </Box>

        <div className="si-box s12">
          <div className="si-bh">
            <h3>Every module in this audit</h3>
            <span className="si-cap-h">{report.evidence.length} evidence records</span>
          </div>
          <div className="si-evl">
            {moduleSummaries(report).map((m) => (
              <a key={m.id} href={`#${m.id}`} className="si-er">
                <span>{m.name}</span>
                <span className="g">{m.line}</span>
                {m.status}
                <span aria-hidden="true">→</span>
              </a>
            ))}
          </div>
        </div>

        {report.fixes.length > 0 ? (
          <div className="si-box s12">
            <div className="si-bh">
              <h3>What to do first</h3>
              <Status kind="live" />
            </div>
            <ol className="si-firstfix">
              {report.fixes.slice(0, 3).map((f, i) => (
                <li key={f.action}>
                  <span className="g">{'ABC'[i]}</span>
                  <div>
                    <p>{f.action}</p>
                    <p className="g small">
                      Order {i + 1} of {report.fixes.length}, {f.effort.toLowerCase()} effort
                    </p>
                  </div>
                </li>
              ))}
            </ol>
            <a href="#actions" className="tlk">
              Open all actions
            </a>
          </div>
        ) : null}
      </div>
    </>
  );
}

function Planned({ title, text, rows }: { title: string; text: string; rows: string[] }) {
  return (
    <div className="si-box">
      <div className="si-bh">
        <h3>{title}</h3>
        <Status kind="plan" />
      </div>
      <p className="g">{text}</p>
      <ul className="si-planned">
        {rows.map((r) => (
          <li key={r}>
            <span className="hatch-sm" aria-hidden="true" />
            {r}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ReportView({ report: stored, pdfHref, linkPath }: { report: Report; pdfHref?: string; linkPath?: string }) {
  // The stored report with the readings worked out at render time (measured fixes, small-sample confidence).
  const report = forRender(stored);
  const readerHref = pdfHref?.replace(/\?print=1$/, '');
  const pdf = pdfHref ? (
    <>
      <a href={readerHref} className="si-report-link">
        Report, 12 pages
      </a>
      <a href={pdfHref} className="btn btn-sm" target="_blank" rel="noopener">
        Download PDF <span aria-hidden="true">↓</span>
      </a>
    </>
  ) : null;
  const namedRows: NamedRow[] = report.competitors.rows.map((r) => ({
    name: r.name,
    audited: r.isAuditedBrand,
    visibility: r.visibility.status === 'scored' ? r.visibility.score : null,
    sentiment: r.sentiment.status === 'scored' ? r.sentiment.score : null,
    visibilityNote: r.visibility.status === 'scored' ? undefined : r.visibility.reason,
    sentimentNote: r.sentiment.status === 'scored' ? undefined : 'reason' in r.sentiment ? r.sentiment.reason : undefined,
  }));

  const tabs = [
    { id: 'overview', label: 'Overview', node: <Overview report={report} /> },
    {
      id: 'ai-visibility',
      label: 'AI visibility',
      node: (
        <>
          <ModuleHead cap="AI visibility" title={`${shareHeadline(report)}.`} em={`Who Gemini recommends when shoppers ask about ${report.category.label.toLowerCase()}.`} status={<Status kind="part" note="Gemini only" />} />
          <Box title="Share of voice" tag={<DataTag report={report} />}>
            <ShareOfVoice report={report} />
          </Box>
          <AiVisibility report={report} />
        </>
      ),
    },
    {
      id: 'product',
      label: 'Product discoverability',
      node: (
        <>
          <ModuleHead cap="Product discoverability" title="Can shoppers find answers" em="on the brand's own site?" status={<Status kind="live" />} />
          <Box title="Buyer questions, checked against the site" tag={<DataTag report={report} />}>
            <Discoverability
              items={discoverabilityItems(report)}
              pagesRead={report.contentGap.detail.pagesRead}
              domain={report.contentGap.detail.domain}
              brand={report.brand}
              illustrative={report.illustrative}
            />
          </Box>
          <ContentGaps report={report} />
        </>
      ),
    },
    {
      id: 'audience',
      label: 'Audience',
      node: (
        <>
          <ModuleHead cap="Audience" title={`${audienceHeadline(report)}.`} em={publicationsOnly(report) ? 'Every counted opinion here is from a publication.' : 'What people say in reviews, Reddit and YouTube.'} status={<Status kind="live" />} />
          <Box title={`What ${opinionSplit(report).counted} opinions say`} tag={<DataTag report={report} />}>
            <OpinionUnits report={report} />
          </Box>
          <AudiencePerception report={report} />
        </>
      ),
    },
    {
      id: 'competitor-map',
      label: 'Competitors',
      node: (
        <>
          <ModuleHead cap="Competitors" title={`${competitiveHeadline(report)}.`} em="Seen by Gemini against liked by people." status={<Status kind="live" />} />
          {report.competitors.kind === 'recommended_brands' ? null : (
            <div className="si-grid12">
              <div className="si-box s5">
                <NamedByAi rows={namedRows} />
              </div>
              <Box className="s7" title="Perceptual map" tag={<DataTag report={report} />}>
                <PerceptualMap report={report} />
              </Box>
            </div>
          )}
          <CompetitorComparison report={report} />
        </>
      ),
    },
    {
      id: 'opportunities',
      label: 'Opportunities',
      node: (
        <>
          <ModuleHead cap="Opportunities" title="Where people and Gemini" em="part ways" status={<Status kind="live" />} />
          <Disconnect report={report} />
          <BetweenTheLines report={report} />
        </>
      ),
    },
    {
      id: 'actions',
      label: 'Actions',
      node: (
        <>
          <ModuleHead cap="Actions" title="What to do" em="and what each fix rests on" status={<Status kind="live" />} />
          <FixList report={report} />
        </>
      ),
    },
    {
      id: 'search',
      label: 'Search and SEO',
      planned: true,
      node: (
        <>
          <ModuleHead cap="Search and SEO" title="Search hygiene" em="for the pages AI tools read" status={<Status kind="plan" />} />
          <Planned
            title="Six checks, none running yet"
            text="This module is planned. It is not part of this audit, so nothing here is a result."
            rows={['Page titles', 'Meta descriptions', 'Headings', 'Robots rules', 'Structured product data', 'Internal links to product pages']}
          />
        </>
      ),
    },
    {
      id: 'history',
      label: 'History',
      planned: true,
      node: (
        <>
          <ModuleHead cap="History" title="Changes between audits" em="are not compared yet" status={<Status kind="plan" />} />
          <Planned
            title="Comparing audits is planned"
            text="Each report is kept for 7 days. Audits you start or open on this device are listed under My audits, where you can reopen them while they are kept."
            rows={['Score changes between audits', 'New or resolved complaints', 'Questions newly answered on the site']}
          />
          <p className="mt-6">
            <Link href="/history" className="tlk">
              Open My audits
            </Link>
          </p>
        </>
      ),
    },
    {
      id: 'sources',
      label: 'Method',
      node: <SourcesAndMethod report={report} />,
    },
  ];

  return (
    <article className="si-report">
      <ModuleTabs
        tabs={tabs}
        actions={pdf}
        before={
          <>
            {linkPath && !report.illustrative ? (
              <CopyLink path={linkPath} note={<>Save this link to reopen your report until <LocalTime iso={keptUntilIso(report.createdAt)} />.</>} />
            ) : null}
            <Banners report={report} />
          </>
        }
      />
    </article>
  );
}
