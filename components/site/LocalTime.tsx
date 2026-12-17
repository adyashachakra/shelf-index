'use client';

import { useEffect, useState } from 'react';
import { formatLocal, formatUtc } from '@/lib/report/dates';

/**
 * A date and time in the visitor's own time zone, with the zone name. The server cannot know the zone, so the
 * first render shows UTC (labelled UTC, never a wrong local time) and the browser switches it after mount.
 */
export function LocalTime({ iso }: { iso: string | null | undefined }) {
  const [local, setLocal] = useState<string | null>(null);
  useEffect(() => {
    if (iso) setLocal(formatLocal(iso));
  }, [iso]);
  if (!iso) return <>unknown date</>;
  return (
    <time dateTime={iso} data-local-time="">
      {local ?? formatUtc(iso)}
    </time>
  );
}
