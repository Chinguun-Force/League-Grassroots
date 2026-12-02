'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

/** Thin orange bar at the top while a page change is in flight (link clicks and form posts). */
export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [width, setWidth] = useState(0);
  const [visible, setVisible] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const safety = useRef<ReturnType<typeof setTimeout> | null>(null);

  const start = () => {
    if (timer.current) return;
    setVisible(true);
    setWidth(12);
    timer.current = setInterval(() => setWidth((w) => (w < 85 ? w + (90 - w) * 0.12 : w)), 200);
    safety.current = setTimeout(done, 10000); // e.g. a form that stayed on the page with an error
  };
  const done = () => {
    if (timer.current) { clearInterval(timer.current); timer.current = null; }
    if (safety.current) { clearTimeout(safety.current); safety.current = null; }
    setWidth(100);
    setTimeout(() => { setVisible(false); setWidth(0); }, 300);
  };

  // a new URL means the navigation finished
  useEffect(() => { done(); }, [pathname, search]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a');
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      start();
    };
    const onSubmit = (e: SubmitEvent) => { if (!(e.target as HTMLElement)?.closest?.('[data-no-progress]')) start(); };
    document.addEventListener('click', onClick, true);
    document.addEventListener('submit', onSubmit, true);
    return () => { document.removeEventListener('click', onClick, true); document.removeEventListener('submit', onSubmit, true); };
  }, []);

  if (!visible) return null;
  return <div className="navbar-progress" style={{ width: `${width}%`, opacity: width >= 100 ? 0 : 1 }} role="progressbar" aria-label="Ачаалж байна" />;
}
