import Link from 'next/link';
import { AuditForm } from '@/components/AuditForm';
import { AuditCounter } from '@/components/site/AuditCounter';
import { CardSwap, ShareBar } from '@/components/site/CardSwap';
import { ImageTrail } from '@/components/site/ImageTrail';
import { EXAMPLE } from '@/components/site/landing-data';
import { ModuleRows, type ModuleRow } from '@/components/site/ModuleRows';
import { QuestionExplorer } from '@/components/site/QuestionExplorer';
import { ScrollLit } from '@/components/site/ScrollLit';

const ROWS: ModuleRow[] = [
  {
    name: 'AI visibility',
    line: 'How often and how early Gemini names the brand across eight shopper questions.',
    status: 'part',
    note: 'Gemini only',
    href: '/example#ai-recommendations',
    reveal: <ShareBar />,
  },
  {
    name: 'Audience',
    line: 'What reviews, Reddit threads and YouTube comments say, scored from counted opinions.',
    status: 'live',
    href: '/example#audience-perception',
    reveal: (
      <p className="bigq">
        Example: {EXAMPLE.opinions} counted opinions from {EXAMPLE.sources} sources, perception {EXAMPLE.perception}.
      </p>
    ),
  },
  {
    name: 'Product discoverability',
    line: 'Whether the brand’s own pages answer the questions shoppers ask.',
    status: 'live',
    href: '/example#content-gaps',
    reveal: (
      <p className="bigq">
        Example: {EXAMPLE.gapMissing} of {EXAMPLE.gapItems} buyer questions not found in {EXAMPLE.pagesRead} pages.
      </p>
    ),
  },
  {
    name: 'Competitors',
    line: 'The brands Gemini names instead, on the same two measures.',
    status: 'live',
    href: '/example#competitors',
    reveal: <p className="bigq">Liked by people and named by AI are two scores, shown side by side, never combined.</p>,
  },
  {
    name: 'Between the lines',
    line: 'Patterns such as a rival credited with the brand’s own claim, reported only with evidence.',
    status: 'live',
    href: '/example#between-the-lines',
    reveal: <p className="bigq">When the evidence is not there, the report says it cannot assess the pattern.</p>,
  },
  {
    name: 'Fix list',
    line: 'A short list of fixes, each tied to its evidence and stated as a hypothesis.',
    status: 'live',
    href: '/example#fix-list',
    reveal: <p className="bigq">A hypothesis, not a guarantee. A second audit tests it.</p>,
  },
  {
    name: 'Search and SEO',
    line: 'Titles, descriptions and robots rules. Not part of the audit yet.',
    status: 'plan',
    href: '/#method',
    reveal: <p className="bigq muted">Empty by design until the modules ship.</p>,
  },
  {
    name: 'History',
    line: 'What changed since the last audit.',
    status: 'plan',
    href: '/#method',
    reveal: <p className="bigq muted">Reports are kept seven days, so there is nothing older to compare yet.</p>,
  },
];

const METHOD: [string, string, string][] = [
  [
    'Gemini API recommendation visibility',
    'Eight questions a shopper would ask in the category are put to Google’s Gemini model, one at a time and without naming the brand. The score reflects how often and how early Gemini recommends it.',
    '20% 10%',
  ],
  [
    'Audience perception',
    'Reddit threads found through web search, independent reviews and a sample of public YouTube comments are read for sentiment and for the praise and complaints that keep coming up.',
    '70% 30%',
  ],
  [
    'Content gap severity (higher = worse)',
    'The brand’s own pages are checked against the questions shoppers ask. A higher score means more of those questions go unanswered.',
    '90% 90%',
  ],
];

export default function HomePage() {
  return (
    <div className="si-home">
      <section className="si-hero si-wrap">
        <div className="si-hl2">
          <h1>See what AI says when shoppers ask about your brand</h1>
          <p className="si-hsub">
            One audit asks Gemini the questions shoppers ask, reads what customers actually say, checks the brand’s own site,
            and shows where they disagree, with a source behind every finding.
          </p>
          <div className="si-hcta">
            <Link href="#start" className="btn">
              Start an audit <span aria-hidden="true">→</span>
            </Link>
            <Link href="/example" className="tlk">
              Example report
            </Link>
          </div>
          <p className="g small">Free, no sign-up. The cards walk through one illustrative audit.</p>
        </div>
        <CardSwap />
      </section>

      <section className="si-intro si-wrap" aria-labelledby="intro-h">
        <ScrollLit text="Being mentioned is only the first question." className="si-intro-h" />
        <p className="si-intro-p" id="intro-h">
          Shelf Index follows a brand through the moments that decide a sale: how it is <em>discovered</em> when shoppers
          ask AI, how it is <em>represented</em> on its own pages, how it is <em>evaluated</em> by the people who talk about
          it, and how it is <em>compared</em> with the rivals named instead. Each finding links to its source, and each gap
          becomes a specific fix you can test.
        </p>
      </section>

      <section id="modules" className="si-mods scroll-mt-24">
        <div className="si-sh si-wrap">
          <h2 className="si-h2">One audit, read from every side</h2>
          <p className="g">Hover a row. The numbers come from the illustrative example report.</p>
        </div>
        <div className="si-wrap">
          <ModuleRows rows={ROWS} />
        </div>
      </section>

      <section className="si-play" aria-labelledby="play-h">
        <div className="si-sh si-wrap">
          <h2 id="play-h" className="si-h2">
            Pick a category, see what shoppers ask
          </h2>
          <p className="g">
            Question themes per category. The only answers shown are from the illustrative example, and say so.
          </p>
        </div>
        <QuestionExplorer />
      </section>

      <section id="method" className="si-stack si-wrap scroll-mt-24" aria-label="What an audit measures">
        {METHOD.map(([title, text, at]) => (
          <div key={title} className="si-card grain" style={{ ['--cx' as string]: at }}>
            {/* A trailing bracket ("(higher = worse)") stays whole on one line, after a real space (Safari, 25 Dec 2026). */}
            <h3>
              {title.includes(' (') ? (
                <>
                  {title.slice(0, title.indexOf(' ('))}{' '}
                  <span className="si-nowrap">{title.slice(title.indexOf(' (') + 1)}</span>
                </>
              ) : (
                title
              )}
            </h3>
            <p>{text}</p>
          </div>
        ))}
      </section>

      <section className="si-method-notes si-wrap">
        <div className="si-split">
          <h2 className="si-h2">Then it reads between the lines</h2>
          <div className="si-prose">
            <p>
              A competitor credited with the brand’s own signature claim, a complaint repeated as fact, an outdated product,
              a brand people discuss that Gemini barely mentions. Each pattern is reported only when the evidence supports it.
              When it does not, the report says so.
            </p>
            <p>
              The scores are calculated in code from labeled evidence, and each comes with a confidence level. If there is
              not enough data for a score, you will see “insufficient data” and the reason, never a guess.
            </p>
            <p className="g">
              This measures the Gemini API only, not every AI assistant, and it works from samples of public information. The
              tool runs entirely on free quotas, so only a few new audits can run each day. Reports are kept for 7 days.{' '}
              <Link href="/privacy">Privacy and data</Link>.
            </p>
          </div>
        </div>
      </section>

      <section id="start" className="si-start scroll-mt-24" aria-labelledby="start-h">
        <div className="si-start-l si-wrap-l">
          <p className="g">Start an audit</p>
          <h2 id="start-h" className="si-h1">
            Which brand?
          </h2>
          <AuditCounter />
          <AuditForm />
          <p className="g small">
            Not ready to run one? <Link href="/example">Read the example report</Link> first.
          </p>
        </div>
        <aside className="si-start-r grain" aria-label="What the audit reads">
          <p className="cap">What the audit reads</p>
          <h3>Five sources, one audit</h3>
          <ul>
            <li>
              <b>Gemini answers</b>
              <span>8 shopper questions, the brand not named</span>
            </li>
            <li>
              <b>Brand site</b>
              <span>Pages checked against buyer questions</span>
            </li>
            <li>
              <b>YouTube</b>
              <span>Videos and comments, sponsorship flagged</span>
            </li>
            <li>
              <b>Reviews</b>
              <span>Independent review pages</span>
            </li>
            <li>
              <b>Reddit</b>
              <span>Threads found through web search</span>
            </li>
          </ul>
          <p className="cap">An empty source is labelled unavailable, never zero.</p>
        </aside>
      </section>

      <section className="si-cta grain" aria-labelledby="cta-h">
        <h2 id="cta-h">Audit a brand</h2>
        <p>Free. No account. A few minutes.</p>
        <Link href="#start" className="btn btn-dark">
          Start <span aria-hidden="true">→</span>
        </Link>
      </section>

      <section className="si-wrap si-ft-wrap no-print" aria-hidden="true">
        <ImageTrail />
      </section>
    </div>
  );
}
