// A quote just made, handed from the sheet of a new quote to the quote's own page, which the router opens as another
// screen, with what is written on the sheet until that page opens.
import type { Written } from '../composables/useWritten';
import type { QuoteOut } from '../../../../frontend/generated/operation-types/invoice';

export interface SavedQuote {
  quote: QuoteOut;
  /** What was written after the quote was sent. */
  written: () => Written;
}

let left: SavedQuote | null = null;

export function leaveSavedQuote(saved: SavedQuote): void {
  left = saved;
}

/** The quote left for the page of `id`, once. */
export function takeSavedQuote(id: string | undefined): SavedQuote | null {
  if (left?.quote.id !== id) return null;
  const saved = left ?? null;
  left = null;
  return saved;
}
