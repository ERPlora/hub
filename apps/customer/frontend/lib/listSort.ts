// The customer list reads take their sort as the column and whether it runs descending, not as a direction.
import type { ServerTableQuery, SplitSortQuery } from '../../../../base/frontend/lib/server-table';

export function withDescending<S extends string>({ dir, ...query }: SplitSortQuery<S>): ServerTableQuery<S> & { descending: boolean } {
  return { ...query, descending: dir === 'desc' };
}
