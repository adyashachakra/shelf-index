import type { Metadata } from 'next';
import { PrintReport } from '@/components/report/PrintReport';
import { PrintToolbar } from '@/components/report/PrintToolbar';
import { EXAMPLE_REPORT } from '@/lib/report/example-report';

export const metadata: Metadata = { title: { absolute: 'Shelf Index - Example report' }, robots: { index: false } };

export default async function ExamplePdfPage({ searchParams }: { searchParams: Promise<{ print?: string }> }) {
  const { print } = await searchParams;
  return (
    <>
      <PrintToolbar backHref="/example" auto={print === '1'} />
      <PrintReport report={EXAMPLE_REPORT} />
    </>
  );
}
