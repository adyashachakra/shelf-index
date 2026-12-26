import type { Metadata } from 'next';
import { ReportDocument } from '@/components/report/ReportDocument';
import { EXAMPLE_REPORT } from '@/lib/report/example-report';

export const metadata: Metadata = { title: { absolute: 'Shelf Index - Example report' }, robots: { index: false } };

export default async function ExamplePdfPage({ searchParams }: { searchParams: Promise<{ print?: string }> }) {
  const { print } = await searchParams;
  return (
    <ReportDocument report={EXAMPLE_REPORT} backHref="/example" auto={print === '1'} />
  );
}
