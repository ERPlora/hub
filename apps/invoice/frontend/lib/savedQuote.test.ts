import { describe, expect, it } from 'vitest';

import { QUOTE } from '../__tests__/quote';
import { leaveSavedQuote, takeSavedQuote } from './savedQuote';

describe('savedQuote', () => {
  it('is taken once, and only by the page of that quote', () => {
    const left = { quote: QUOTE, written: () => [] };
    leaveSavedQuote(left);
    expect(takeSavedQuote('another')).toBeNull();
    expect(takeSavedQuote(QUOTE.id)).toBe(left);
    expect(takeSavedQuote(QUOTE.id)).toBeNull();
  });
});
