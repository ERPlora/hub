import { ApiError } from '@erplora/ui/sdk';
import { describe, expect, it } from 'vitest';

import { shownChanged } from './as-shown';

describe('shownChanged', () => {
  it.each([
    ['the order of a table', new ApiError(409, 'online_order.shown_changed', 'A price changed.')],
    ['a booking', new ApiError(409, 'online_booking.shown_changed', 'The price of a service changed.')],
  ])('%s refused for what the page showed: read it again', (_, error) => {
    expect(shownChanged(error)).toBe(true);
  });

  it.each([
    ['another refusal', new ApiError(409, 'online_order.not_on_menu', 'Gone.')],
    ['a code that only ends alike', new ApiError(409, 'online_order.not_shown_changed', 'Other.')],
    ['no answer', new ApiError(0, 'network_error', '')],
    ['anything that is no answer', new TypeError('Failed to fetch')],
  ])('%s is not', (_, error) => {
    expect(shownChanged(error)).toBe(false);
  });
});
