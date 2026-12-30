import type { SourceAdapter, SourceId } from '../types';
import { torobAdapter } from './torob';
import { digikalaAdapter } from './digikala';
import { emallsAdapter } from './emalls';
import { basalamAdapter } from './basalam';
import { snappshopAdapter } from './snappshop';

/** All sources, in display order. Add a new adapter here (see README → "Adding a new source"). */
export const adapters: SourceAdapter[] = [torobAdapter, digikalaAdapter, emallsAdapter, basalamAdapter, snappshopAdapter];

export const adapterById = (id: SourceId) => adapters.find(a => a.id === id);
