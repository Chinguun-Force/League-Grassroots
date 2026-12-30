'use client';

// Offline-first event queue. Every tap is saved to IndexedDB first, then sent.
// If the gym Wi-Fi drops, scoring continues; the queue drains when the connection returns.

import { createStore, get, update } from 'idb-keyval';
import type { GameBundle, GameEvent } from '../types';
import { data } from '../data';
import { report } from '../activity/report';

const store = typeof indexedDB !== 'undefined' ? createStore('league', 'queue') : undefined;
const key = (gameId: string) => `pending:${gameId}`;

let counter = 0;
/** Monotonic per device: ms timestamp * 1000 + counter. */
export function nextSeq(): number {
  counter = (counter + 1) % 1000;
  return Date.now() * 1000 + counter;
}

export function newId(): string {
  return crypto.randomUUID();
}

export function deviceId(): string {
  if (typeof localStorage === 'undefined') return 'server';
  try {
    let id = localStorage.getItem('league.device');
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem('league.device', id);
    }
    return id;
  } catch {
    return 'no-storage';
  }
}

export async function pending(gameId: string): Promise<GameEvent[]> {
  if (!store) return [];
  return (await get<GameEvent[]>(key(gameId), store)) ?? [];
}

export async function enqueue(event: GameEvent): Promise<void> {
  if (!store) return;
  // update() reads and writes in one IndexedDB transaction, so fast taps never overwrite each other
  await update<GameEvent[]>(key(event.gameId), (list) => [...(list ?? []), event], store);
}

const flushing = new Set<string>();

/** Sends queued events; returns how many are still waiting. */
export async function flush(gameId: string): Promise<number> {
  if (!store || flushing.has(gameId)) return (await pending(gameId)).length;
  flushing.add(gameId);
  try {
    const list = await pending(gameId);
    if (!list.length) return 0;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return list.length;
    await data().pushEvents(list);
    // keep anything enqueued while we were sending
    const sent = new Set(list.map((e) => e.id));
    let left = 0;
    await update<GameEvent[]>(key(gameId), (now) => {
      const rest = (now ?? []).filter((e) => !sent.has(e.id));
      left = rest.length;
      return rest;
    }, store);
    return left;
  } catch (e) {
    void report('warning', `Оноо сервер рүү илгээгдсэнгүй, төхөөрөмж дээр хадгалагдсан: ${e instanceof Error ? e.message : (e as { message?: string })?.message ?? ''}`);
    return (await pending(gameId)).length;
  } finally {
    flushing.delete(gameId);
  }
}

/** Last good copy of a game, so a reload inside a gym without Wi-Fi still opens it. */
export async function cacheBundle(bundle: GameBundle): Promise<void> {
  if (!store) return;
  await update<GameBundle>(`bundle:${bundle.game.id}`, () => bundle, store);
}

export async function cachedBundle(gameId: string): Promise<GameBundle | undefined> {
  if (!store) return undefined;
  return get<GameBundle>(`bundle:${gameId}`, store);
}
