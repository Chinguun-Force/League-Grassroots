'use client';

import { useEffect, useRef, useState } from 'react';
import type { LiveFeed } from './types';

/** Polls the live feed every `every` ms while the page is visible; keeps the server-time offset for the clock. */
export function useLiveFeed(id: string, initial: LiveFeed | null, every = 2000) {
  const [feed, setFeed] = useState<LiveFeed | null>(initial);
  const [gone, setGone] = useState(false);
  const [, tick] = useState(0);
  const offset = useRef(initial ? initial.serverNow - Date.now() : 0);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      if (document.visibilityState === 'visible') {
        try {
          const res = await fetch(`/api/live/${id}`, { cache: 'no-store' });
          if (res.status === 404) setGone(true);
          else if (res.ok) {
            const f = (await res.json()) as LiveFeed;
            offset.current = f.serverNow - Date.now();
            setGone(false);
            setFeed(f);
          }
        } catch { /* offline for a moment: keep the last picture */ }
      }
      if (!stop) timer = setTimeout(load, every);
    };
    timer = setTimeout(load, initial ? every : 0);
    const iv = setInterval(() => tick((n) => n + 1), 1000); // the clock counts down between polls
    return () => { stop = true; clearTimeout(timer); clearInterval(iv); };
  }, [id, every, initial]);

  return { feed, gone, offset: offset.current };
}
