import { ApiError } from '@erplora/ui/sdk';
import { describe, expect, it } from 'vitest';

import { answerLost, attemptAt, newAttemptKey } from './attempt';

describe('newAttemptKey', () => {
  it('says what it is of, is never the same twice and is a key the server takes', () => {
    const [one, other] = [newAttemptKey('invoice'), newAttemptKey('invoice')];
    expect(one).toMatch(/^invoice-[0-9a-f-]{36}$/);
    expect(other).not.toBe(one);
  });
});

describe('answerLost', () => {
  it.each([
    ['no network', new ApiError(0, 'network_error', '')],
    ['the server broke', new ApiError(500, 'internal_error', '')],
    ['a gateway gave up', new ApiError(504, 'unexpected_response', '')],
    ['a page that is not the API’s', new ApiError(200, 'unexpected_response', '')],
    ['anything that is no answer', new TypeError('Failed to fetch')],
  ])('%s: whether it was made is unknown', (_, error) => {
    expect(answerLost(error)).toBe(true);
  });

  it.each([
    ['a refusal', new ApiError(409, 'invoice.series_inactive', 'Not active.')],
    ['refused fields', new ApiError(422, 'invalid_payload', 'Check them.')],
  ])('%s is an answer: nothing was made', (_, error) => {
    expect(answerLost(error)).toBe(false);
  });
});

describe('attemptAt', () => {
  it('keeps its key through a lost answer and a refusal, and takes another once the server says it was used or the write is done', () => {
    const attempt = attemptAt('quote');
    const first = attempt.key();
    expect(attempt.lost(new ApiError(0, 'network_error', ''))).toBe(true);
    expect(attempt.lost(new ApiError(422, 'invalid_payload', 'Check them.'))).toBe(false);
    expect(attempt.key()).toBe(first);
    expect(attempt.lost(new ApiError(409, 'invoice.quote_attempt_key_reused', 'Already saved.'))).toBe(false);
    const second = attempt.key();
    attempt.done();
    expect(new Set([first, second, attempt.key()]).size).toBe(3);
  });
});
