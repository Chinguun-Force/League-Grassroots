'use client';

import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { isNetwork, isNoise } from '@/lib/activity/device';
import { report } from '@/lib/activity/report';

const PUBLIC = /^\/(login|live|overlay)(\/|$)/;

/** Records that a signed-in user is here, and any problem they run into. Renders nothing. */
export function ActivityBeacon() {
  const path = usePathname();
  const err = useSearchParams().get('err');
  const off = PUBLIC.test(path);

  useEffect(() => { if (!off) void report('visit'); }, [path, off]);
  // the red message a form shows after a failed save
  useEffect(() => { if (!off && err) void report('warning', err); }, [err, off]);

  useEffect(() => {
    if (off) return;
    const send = (m: string) => {
      if (isNoise(m)) return;
      if (isNetwork(m)) void report('warning', 'Сүлжээний холболт тасалдсан');
      else void report('error', m);
    };
    const onError = (e: ErrorEvent) => send(e.message);
    const onReject = (e: PromiseRejectionEvent) => send(e.reason instanceof Error ? e.reason.message : String(e.reason ?? ''));
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onReject);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onReject);
    };
  }, [off]);
  return null;
}
