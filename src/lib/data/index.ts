'use client';

import type { DataSource } from './source';
import { SupabaseSource } from './supabase-source';
import { GrassrootsSource } from './grassroots-source';

let source: DataSource | undefined;

export function data(): DataSource {
  if (!source) {
    source = process.env.NEXT_PUBLIC_DATA_SOURCE === 'grassroots' ? new GrassrootsSource() : new SupabaseSource();
  }
  return source;
}
