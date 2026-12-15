import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="si-foot no-print">
      <div className="si-wrap si-foot-in">
        <nav className="si-foot-links" aria-label="Footer">
          <Link href="/example">Sample report</Link>
          <Link href="/privacy">Privacy and data</Link>
          <Link href="/history">My audits</Link>
          <Link href="/#start">Run an audit</Link>
        </nav>
        <div className="si-foot-note">
          <p>
            Gemini only, today. A few new audits a day on free quotas. Reports kept seven days. Scores are estimates from a
            sample of public information, not verdicts. No ads, no accounts, no payments.
          </p>
          <p>
            Video data comes from YouTube API Services. See <Link href="/privacy">Privacy and data</Link> for what is sent
            where.
          </p>
        </div>
      </div>
      <div className="si-wrap si-foot-credit">
        <p>Built by Adyasha Chakra.</p>
        <p className="si-foot-social">
          <a href="https://www.linkedin.com/in/adyashachakra" rel="noopener noreferrer" target="_blank">
            LinkedIn
          </a>
          <a href="https://github.com/adyashachakra" rel="noopener noreferrer" target="_blank">
            GitHub
          </a>
        </p>
      </div>
    </footer>
  );
}
