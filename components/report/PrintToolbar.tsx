'use client';

import { useEffect } from 'react';

/**
 * The PDF page's toolbar. "Save as PDF" opens the browser's print dialog with this 12-page layout,
 * where "Save as PDF" (desktop) or Share / Save to Files (iPhone and Android) writes the file.
 * Opened from a report's "Download PDF" link, it opens that dialog by itself once fonts have loaded.
 */
export function PrintToolbar({ backHref, auto }: { backHref: string; auto: boolean }) {
  useEffect(() => {
    // Collapsed sections (such as Gemini's saved answers) are opened so the PDF carries them in full.
    document.querySelectorAll<HTMLDetailsElement>('.si-print details').forEach((d) => {
      d.open = true;
    });
  }, []);

  useEffect(() => {
    if (!auto) return;
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      window.setTimeout(() => window.print(), 300);
    };
    if (document.fonts?.ready) void document.fonts.ready.then(go);
    else go();
  }, [auto]);
  return (
    <div className="pp-bar no-print">
      <a href={backHref} className="tlk">
        ← Back to the report
      </a>
      <p>12 pages. In the dialog choose “Save as PDF”. On a phone, use Share, then Save to Files.</p>
      <button type="button" className="btn" onClick={() => window.print()}>
        Save as PDF <span aria-hidden="true">↓</span>
      </button>
    </div>
  );
}
