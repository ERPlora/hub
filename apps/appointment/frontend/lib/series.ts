import type { Frequency } from '../operations/series';

/** How often a series repeats, from the most often to the least. */
export const FREQUENCIES: readonly Frequency[] = ['daily', 'weekly', 'biweekly', 'monthly'];
