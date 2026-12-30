'use client';

// Sends sign-ins, visits and on-screen problems to the super admin's activity log.
// Never throws and never blocks: logging must not get in the way of scoring.
import { supabaseBrowser } from '../supabase/client';
import { deviceLabel } from './device';

export type ReportKind = 'login' | 'visit' | 'warning' | 'error';

const sent = new Map<string, number>();
const QUIET_MS = 5 * 60_000;

export async function report(kind: ReportKind, summary = ''): Promise<void> {
  try {
    if (!navigator.onLine) return;
    const text = summary.slice(0, 500);
    const key = `${kind}:${text}`;
    if (kind !== 'login') {
      if (Date.now() - (sent.get(key) ?? 0) < QUIET_MS) return;
      sent.set(key, Date.now());
    }
    await supabaseBrowser().rpc('log_activity', {
      p_kind: kind, p_summary: text, p_path: window.location.pathname, p_device: deviceLabel(navigator.userAgent),
    });
  } catch { /* the log is best effort */ }
}
