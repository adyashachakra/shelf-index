import { PAGE_TITLES } from '@/lib/report/pages';
import type { Report } from '@/lib/types';
import { ReportReader } from './ReportReader';
import { buildReportPages } from './ReportPages';

export function ReportDocument({ report, backHref, auto }: { report: Report; backHref: string; auto: boolean }) {
  const { pages, appendix } = buildReportPages(report);
  return (
    <div className="si-print">
      <ReportReader titles={PAGE_TITLES} pages={pages} appendix={appendix} backHref={backHref} auto={auto} />
    </div>
  );
}
