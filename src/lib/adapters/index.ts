import type { SourceAdapter, SourceId } from '../types';
import { torobAdapter } from './torob';
import { digikalaAdapter } from './digikala';
import { emallsAdapter } from './emalls';
import { basalamAdapter } from './basalam';
import { snappshopAdapter } from './snappshop';

/**
 * Active sources, in display order. Add a new adapter here (see README → "Adding a new source").
 * Emalls is intentionally NOT active: its robots.txt disallows automated search and it serves a
 * bot challenge (see emalls.ts). The adapter stays in the code; re-add it here only with
 * Emalls' permission or an official partner/API feed.
 */
export const adapters: SourceAdapter[] = [torobAdapter, digikalaAdapter, basalamAdapter, snappshopAdapter];

/** Every adapter in the codebase, including disabled ones. */
export const allAdapters: SourceAdapter[] = [...adapters, emallsAdapter];

export const adapterById = (id: SourceId) => allAdapters.find(a => a.id === id);
