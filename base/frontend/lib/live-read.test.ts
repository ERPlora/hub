import { ApiError, type LiveStatus } from '@erplora/ui/sdk';
import { describe, expect, it } from 'vitest';
import { shallowRef } from 'vue';
import { readFailed, readFailure, useListFailure } from './live-read';

const FAILURE = new ApiError(502, 'unexpected_response', 'The operation could not be completed.');

describe('readFailed', () => {
  it('says an error frame, with or without an answer before it', () => {
    expect(readFailed('error', FAILURE, false)).toBe(true);
    expect(readFailed('error', FAILURE, true)).toBe(true);
  });

  it('says a failure heard before the read ever answered, while the stream tries again', () => {
    expect(readFailed('reconnecting', FAILURE, false)).toBe(true);
  });

  it('says nothing while the stream tries again over what it already answered: what is painted stays', () => {
    expect(readFailed('reconnecting', FAILURE, true)).toBe(false);
  });

  it('says nothing without a failure: loading, live, or a stream that dropped without an answer', () => {
    expect(readFailed('loading', null, false)).toBe(false);
    expect(readFailed('live', null, true)).toBe(false);
    expect(readFailed('reconnecting', null, false)).toBe(false);
  });
});

describe('readFailure', () => {
  it('gives the error a failed read says, and nothing over what it already answered or without a failure', () => {
    expect(readFailure('error', FAILURE, true)).toBe(FAILURE);
    expect(readFailure('reconnecting', FAILURE, false)).toBe(FAILURE);
    expect(readFailure('reconnecting', FAILURE, true)).toBeNull();
    expect(readFailure('live', null, true)).toBeNull();
  });
});

describe('useListFailure', () => {
  const blocking = (error: ApiError | null) => (error?.code === 'app_inactive' ? error.code : null);
  const read = (status: LiveStatus, error: ApiError | null, data?: unknown) => ({ status: shallowRef(status), error: shallowRef(error), data: shallowRef(data) });
  const off = new ApiError(403, 'app_inactive', 'The app is off.');

  it('blocks the page with what the app says blocks it, and the table says nothing then', () => {
    const { blocked, tableError } = useListFailure(read('error', off), blocking);
    expect([blocked.value, tableError.value]).toEqual(['app_inactive', undefined]);
  });

  it('any other failure is the table’s error, also while the connection tries again before the list answered', () => {
    expect(useListFailure(read('error', FAILURE, { rows: [] }), blocking).tableError.value).toBe(FAILURE.message);
    expect(useListFailure(read('reconnecting', FAILURE), blocking).tableError.value).toBe(FAILURE.message);
  });

  it('says nothing over the rows it already has, nor for a list that reads', () => {
    expect(useListFailure(read('reconnecting', FAILURE, { rows: [] }), blocking).tableError.value).toBeUndefined();
    const fine = useListFailure(read('live', null, { rows: [] }), blocking);
    expect([fine.blocked.value, fine.tableError.value]).toEqual([null, undefined]);
  });
});
