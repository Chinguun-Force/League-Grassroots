'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { data } from '../data';
import { computeState } from '../stats/box';
import { cacheBundle, cachedBundle, deviceId, enqueue, flush, newId, nextSeq, pending } from '../offline/queue';
import type { GameBundle, GameEvent } from '../types';

/** The game clock lives on the device; events carry the clock value at the moment of the tap. */
interface ClockState { period: number; clock: number; running: boolean; at: number }
const clockKey = (id: string) => `league.clock.${id}`;

function loadClock(id: string, fallback: ClockState): ClockState {
  try {
    const raw = localStorage.getItem(clockKey(id));
    return raw ? (JSON.parse(raw) as ClockState) : fallback;
  } catch {
    return fallback;
  }
}

export type NewEvent = Omit<GameEvent, 'id' | 'gameId' | 'clientSeq' | 'period' | 'clock'> & { period?: number; clock?: number };

export function useGame(gameId: string) {
  const [bundle, setBundle] = useState<GameBundle | null>(null);
  const [events, setEvents] = useState<GameEvent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [online, setOnline] = useState(true);
  const [waiting, setWaiting] = useState(0);
  const [clock, setClockState] = useState<ClockState>({ period: 1, clock: 360, running: false, at: Date.now() });
  const [, tick] = useState(0);
  const device = useRef('');

  const reload = useCallback(async () => {
    try {
      let b: GameBundle;
      try {
        b = await data().getGameBundle(gameId);
        void cacheBundle(b);
      } catch (err) {
        const cached = await cachedBundle(gameId);
        if (!cached) throw err;
        b = cached; // offline: continue from the last copy on this device
      }
      const local = await pending(gameId);
      const known = new Set(b.events.map((e) => e.id));
      setBundle(b);
      setEvents([...b.events, ...local.filter((e) => !known.has(e.id))]);
      setWaiting(local.length);
      // another device (or a cleared browser): continue from the last recorded moment
      const all = [...b.events, ...local].sort((x, y) => x.clientSeq - y.clientSeq);
      const last = all[all.length - 1];
      const fallback = last
        ? { period: last.period, clock: last.clock, running: false, at: Date.now() }
        : { period: 1, clock: b.game.periodSeconds, running: false, at: Date.now() };
      setClockState(loadClock(gameId, fallback));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [gameId]);

  useEffect(() => {
    device.current = deviceId();
    void reload();
  }, [reload]);

  // connection + background sync
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    const iv = setInterval(async () => setWaiting(await flush(gameId)), 4000);
    const hb = setInterval(() => { if (navigator.onLine) void data().heartbeat(gameId, device.current).catch(() => {}); }, 30000);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
      clearInterval(iv);
      clearInterval(hb);
    };
  }, [gameId]);

  // running clock: re-render every second
  useEffect(() => {
    if (!clock.running) return;
    const iv = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(iv);
  }, [clock.running]);

  const saveClock = useCallback((c: ClockState) => {
    setClockState(c);
    try { localStorage.setItem(clockKey(gameId), JSON.stringify(c)); } catch { /* private mode */ }
    // share it with the live page / OBS overlay; offline or not yet migrated → the device clock still works
    data().pushClock(gameId, c.period, c.clock, c.running).catch(() => {});
  }, [gameId]);

  const clockNow = clock.running ? Math.max(0, clock.clock - Math.floor((Date.now() - clock.at) / 1000)) : clock.clock;

  // stop the clock at 0:00
  useEffect(() => {
    if (clock.running && clockNow === 0) saveClock({ ...clock, clock: 0, running: false, at: Date.now() });
  }, [clock, clockNow, saveClock]);

  const record = useCallback(async (e: NewEvent): Promise<GameEvent> => {
    const full: GameEvent = {
      ...e,
      id: newId(),
      gameId,
      clientSeq: nextSeq(),
      period: e.period ?? clock.period,
      clock: e.clock ?? clockNow,
    };
    setEvents((list) => [...list, full]);
    await enqueue(full);
    setWaiting(await flush(gameId));
    return full;
  }, [gameId, clock.period, clockNow]);

  const toggleClock = useCallback((run?: boolean) => {
    const running = run ?? !clock.running;
    if (running && clockNow === 0) return;
    saveClock({ period: clock.period, clock: clockNow, running, at: Date.now() });
  }, [clock.period, clock.running, clockNow, saveClock]);

  const setPeriod = useCallback((period: number, seconds: number) => {
    saveClock({ period, clock: seconds, running: false, at: Date.now() });
  }, [saveClock]);

  const state = useMemo(() => {
    if (!bundle) return null;
    const g = bundle.game;
    return computeState(events, bundle.roster, [g.home.id, g.away.id], g.periodSeconds, clockNow);
    // clockNow changes every second while running → minutes tick live
  }, [bundle, events, clockNow]);

  return {
    bundle, setBundle, events, state, error, online, waiting, reload, record,
    clock: { period: clock.period, seconds: clockNow, running: clock.running },
    toggleClock, setPeriod, deviceId: () => device.current,
  };
}

export type UseGame = ReturnType<typeof useGame>;
