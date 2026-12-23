// `refusal(error, fallback)`: the server's refusal as it came, already in the person's language; the screen's own
// sentence for a failure the server did not word.
import { ApiError } from '@erplora/ui/sdk';
import { describe, expect, it } from 'vitest';

import { refusal } from './refusal';

const FALLBACK = 'Could not change the name. Check the connection and try again.';
const TOO_LONG = 'That name is too long. Give it a shorter one and save again.';

describe('refusal', () => {
  it('is nothing without an error', () => {
    expect(refusal(null, FALLBACK)).toBeNull();
    expect(refusal(undefined, FALLBACK)).toBeNull();
  });

  it('keeps the server’s sentence alone, with its code and its fields', () => {
    expect(refusal(new ApiError(422, 'base.device_name_too_long', TOO_LONG, { name: 'too_long' }), FALLBACK)).toEqual({
      message: TOO_LONG,
      code: 'base.device_name_too_long',
      status: 422,
      fields: { name: 'too_long' },
    });
    expect(refusal(new ApiError(404, 'base.device_unknown', 'Gone.'), FALLBACK)).toEqual({ message: 'Gone.', code: 'base.device_unknown', status: 404 });
  });

  it.each([
    ['no network', new ApiError(0, 'network_error', 'No connection.')],
    ['a request the browser could not make', new ApiError(0, 'client_error', 'Failed to fetch')],
    ['an answer that is not the envelope', new ApiError(403, 'unexpected_response', 'Something unexpected.')],
    ['a breakdown told by the live stream', new ApiError(0, 'internal_error', 'The live query failed.')],
    ['a 5xx with a sentence', new ApiError(503, 'base.hub_busy', 'Busy.')],
    ['a refusal without a sentence', new ApiError(422, 'invalid_payload', '  ')],
    ['what is not an API error', new TypeError('boom')],
  ])('says the screen’s sentence for %s', (_case, error) => {
    expect(refusal(error, FALLBACK)?.message).toBe(FALLBACK);
  });
});
