'use client';

import type { DataSource } from './source';
import { SupabaseSource } from './supabase-source';

let source: DataSource | undefined;

/** The statistician screens read/write the League database (Supabase).
 *  Grassroots data arrives by import (lib/grassroots/sync.ts); stats leave through /api/v1. */
export function data(): DataSource {
  if (!source) source = new SupabaseSource();
  return source;
}
