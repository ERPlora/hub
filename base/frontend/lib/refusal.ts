import type { FormModalError } from '@erplora/ui/components';
import { ApiError } from '@erplora/ui/sdk';

/** Codes of failures that carry no sentence for a person: the SDK's, and the server's own breakdown. */
const UNWORDED = new Set(['client_error', 'network_error', 'unexpected_response', 'internal_error']);

/** What a person reads when a command failed: the server's refusal alone, with its fields; or `fallback`, the
 *  screen's own sentence, when the server gave no reason (no network, a 5xx, an answer that is not the API's). */
export function refusal(error: unknown, fallback: string): FormModalError | null {
  if (error === null || error === undefined) return null;
  if (!(error instanceof ApiError)) return { message: fallback };
  const worded = !UNWORDED.has(error.code) && error.status < 500 && error.message.trim() !== '';
  return {
    message: worded ? error.message : fallback,
    code: error.code,
    status: error.status,
    ...(error.fields ? { fields: error.fields } : {}),
  };
}
