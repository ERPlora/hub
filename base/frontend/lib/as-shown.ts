// What a public page showed its visitor of what they ask for (a total, a price, how long a service lasts) goes with the
// request, and the server refuses it when that is no longer so (base/as_shown.py): nothing was saved, and the page reads
// it again before the visitor asks again.
import { ApiError } from '@erplora/ui/sdk';

/** The server refused because what the page showed is no longer so. */
export const shownChanged = (error: unknown): boolean =>
  error instanceof ApiError && error.code.endsWith('.shown_changed');
