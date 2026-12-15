import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PrintReport } from '@/components/report/PrintReport';
import { PrintToolbar } from '@/components/report/PrintToolbar';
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
  return (
    <>
      <PrintToolbar backHref={`/report/${id}`} auto={print === '1'} />
      <PrintReport report={report} />
    </>
  );
}
