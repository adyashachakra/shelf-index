'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';

/**
 * "Copy link" for a report, with a line asking the visitor to save it. There are no accounts, so this link (or the
 * PDF, which prints it) is how a visitor gets the report back on another device or after clearing browser data.
 * The link is always the report's own address: it forwards to the progress page while the audit runs, and it keeps
 * working for the whole retention period, unlike the progress page's address, which expires after about a day.
 * If the browser refuses to copy, the link is shown in a box to copy by hand.
 */
export function CopyLink({ path, note }: { path: string; note: ReactNode }) {
  const [url, setUrl] = useState(path);
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const box = useRef<HTMLInputElement | null>(null);

  useEffect(() => setUrl(window.location.origin + path), [path]);
  useEffect(() => {
    if (state === 'manual') box.current?.select();
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setState('copied');
    } catch {
      setState('manual');
    }
  }

  return (
    <div className="si-copylink">
      <button type="button" className="btn btn-sm" onClick={copy}>
        Copy link
      </button>
      <p className="si-copylink-note">
        {note}
        <span className="sr-only" aria-live="polite">
          {state === 'copied' ? ' Link copied.' : ''}
        </span>
        {state === 'copied' ? <span aria-hidden="true"> Copied.</span> : null}
      </p>
      {state === 'manual' ? (
        <input ref={box} className="si-copylink-box" readOnly value={url} aria-label="Report link" onFocus={() => box.current?.select()} />
      ) : null}
    </div>
  );
}
