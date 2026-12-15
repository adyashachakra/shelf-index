'use client';

import { useEffect } from 'react';
import { rememberAudit } from '@/lib/history';

/** Adds a real (not example) report to this device's "My audits" list when it is opened. Renders nothing. */
export function RememberReport({ id, brand, category, createdAt }: { id: string; brand: string; category: string; createdAt: string }) {
  useEffect(() => {
    rememberAudit({ id, brand, category, reportCreatedAt: createdAt });
  }, [id, brand, category, createdAt]);
  return null;
}
