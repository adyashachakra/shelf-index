import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { ReportDocument } from '@/components/report/ReportDocument';
import { loadReport } from '@/lib/cache/reports';
import { isValidAuditId } from '@/lib/validation/input';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  if (!isValidAuditId(id)) return { title: 'Report PDF' };
  try {
    const report = await loadReport(id);
    // The browser uses the page title as the suggested PDF file name.
    return { title: { absolute: report ? `Shelf Index - ${report.brand} - ${report.createdAt.slice(0, 10)}` : 'Shelf Index - Report PDF' }, robots: { index: false } };
  } catch {
    return { title: 'Report PDF', robots: { index: false } };
  }
}

export default async function ReportPdfPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ print?: string }> }) {
  const { id } = await params;
  const { print } = await searchParams;
  if (!isValidAuditId(id)) notFound();
  let report;
  try {
    report = await loadReport(id);
  } catch {
    report = null;
  }
  if (!report) notFound();
  const origin = await siteOrigin();
  return (
    <ReportDocument
      report={report}
      backHref={`/report/${id}`}
      auto={print === '1'}
      reportUrl={origin ? `${origin}/report/${id}` : undefined}
    />
  );
}

/**
 * This site's own address, from the request, for the link printed in the PDF. No site address is configured, and
 * the request's own host is right on every deployment (Preview prints its Preview link). A host that does not look
 * like a plain host name is ignored, and the PDF then falls back to the short report number.
 */
async function siteOrigin(): Promise<string | null> {
  const h = await headers();
  const host = (h.get('x-forwarded-host') ?? h.get('host') ?? '').split(',')[0].trim();
  if (!/^[a-z0-9.-]+(:\d{1,5})?$/i.test(host)) return null;
  const proto = (h.get('x-forwarded-proto') ?? '').split(',')[0].trim();
  const scheme = proto === 'http' || proto === 'https' ? proto : host.startsWith('localhost') ? 'http' : 'https';
  return `${scheme}://${host}`;
}
