// A write whose answer may be lost on its way (a phone whose coverage comes and goes): the write carries its attempt's
// key, the retry carries the same one, and the server answers with what the first try made.
import { ApiError } from '@erplora/ui/sdk';

/** The key of a new attempt at making `of` (`invoice`, `sale`…). */
export const newAttemptKey = (of: string): string => `${of}-${globalThis.crypto.randomUUID()}`;

/** The answer never arrived or could not be read: whether the write was made is unknown. */
export function answerLost(error: unknown): boolean {
  if (!(error instanceof ApiError)) return true;
  return error.status === 0 || error.status >= 500 || error.code === 'unexpected_response';
}

/** The attempts of a screen at making `of`, one after another. */
export function attemptAt(of: string) {
  let key = newAttemptKey(of);
  const another = () => {
    key = newAttemptKey(of);
  };
  return {
    key: () => key,
    /** What was made is done with, or another one starts: the next write is another attempt. */
    done: another,
    /** Whether the answer was lost. The attempt goes on, unless the server says that its key made something else. */
    lost(error: unknown): boolean {
      if (error instanceof ApiError && error.code.endsWith('attempt_key_reused')) another();
      return answerLost(error);
    },
  };
}
