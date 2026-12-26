import type { Metadata } from 'next';
import { HistoryList } from '@/components/site/HistoryList';

export const metadata: Metadata = { title: 'My audits', robots: { index: false } };

export default function HistoryPage() {
  return (
    <div className="si-wrap si-hist">
      <p className="si-meta">My audits</p>
      <h1 className="si-h1">Audits on this device</h1>
      <p className="si-hist-lead">
        Audits you start or open in this browser are listed here, so you can reopen a report or download its PDF while it is kept. Reports are
        deleted from Shelf Index 7 days after they are generated.
      </p>
      <HistoryList />
      <p className="si-hist-note">
        This list is stored only in this browser. It is not an account: it does not sync to your other devices, and clearing your browser data
        removes it. It holds each report&apos;s link, brand, category and dates. The list itself is not sent anywhere; to show each report&apos;s status, this page asks Shelf Index whether that report is still kept, by its id.
      </p>
    </div>
  );
}
