'use client';

import type { DataSource } from './source';
import { NotConnectedSource } from './not-connected-source';

let source: DataSource | undefined;

/** The statistician screens read/write the League data through this one DataSource.
 *  Swap NotConnectedSource for a real implementation when the database is connected. */
export function data(): DataSource {
  if (!source) source = new NotConnectedSource();
  return source;
}
