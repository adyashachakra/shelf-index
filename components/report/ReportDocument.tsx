import { keptUntilIso } from '@/lib/report/dates';
import { PAGE_TITLES } from '@/lib/report/pages';
import { LocalTime } from '../site/LocalTime';
import type { Report } from '@/lib/types';
import { ReportReader } from './ReportReader';
import { buildReportPages } from './ReportPages';

/**
 * reportUrl is the report's full address, printed in the footer of every sheet so the PDF leads back to the live
 * report while it is kept. It is left out for the illustrative example, which has no real report behind it.
 */
export function ReportDocument({ report, backHref, auto, reportUrl }: { report: Report; backHref: string; auto: boolean; reportUrl?: string }) {
  const { pages, appendix } = buildReportPages(report, reportUrl);
  return (
    <div className="si-print">
      <ReportReader
        titles={PAGE_TITLES}
        pages={pages}
        appendix={appendix}
        brand={report.brand}
        footer={
          reportUrl && !report.illustrative
            ? <>Report kept until <LocalTime iso={keptUntilIso(report.createdAt)} /> at {reportUrl}</>
            : <>Report {report.id.slice(0, 8)}, kept until <LocalTime iso={keptUntilIso(report.createdAt)} />{report.illustrative ? '. Illustrative example' : ''}</>
        }
        backHref={backHref}
        auto={auto}
      />
    </div>
  );
}
