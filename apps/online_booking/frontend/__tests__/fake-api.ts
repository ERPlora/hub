import type { ApiClient } from '@erplora/ui/sdk';
import { vi } from 'vitest';

/** A stand-in for the API client whose calls are answered by `answer`, for the composables' tests. */
export function fakeApi(answer: () => Promise<unknown>) {
  const call = vi.fn(answer);
  return { api: { call } as unknown as Pick<ApiClient, 'call'>, call };
}
