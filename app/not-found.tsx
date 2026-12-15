import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="si-wrap si-page">
      <h1 className="si-h1">That page was not found</h1>
      <p className="mt-3">
        Reports are kept for 7 days, so an older link may have expired. You can run the audit again or read the example
        report.
      </p>
      <p className="mt-4">
        <Link href="/">Run an audit</Link> or <Link href="/example">read the example report</Link>.
      </p>
    </div>
  );
}
