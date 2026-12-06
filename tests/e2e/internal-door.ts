// A call to the stack's Hub as erplora.com makes it: `/internal/…` on 127.0.0.1, signed with the secret both share
// (HMAC-SHA256 of `<timestamp>.<body>`).
import { createHmac } from 'node:crypto';

import { STACK } from './stack';

/** The secret this stack's Hub hears `/internal` with (its local default unless the run exports another). */
const SECRET = process.env.INTERNAL_SHARED_SECRET || 'local-internal-shared-secret';

/** `method` on the Hub's `path` with `body`, signed with `secret`, or unsigned when it is null. */
export async function internalCall(method: 'PUT' | 'POST', path: string, body: string, secret: string | null = SECRET): Promise<Response> {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'X-Erplora-Timestamp': timestamp };
  if (secret !== null) headers['X-Erplora-Signature'] = createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');
  return fetch(`http://127.0.0.1:${STACK.hubPort}${path}`, { method, headers, body });
}

/** `PUT <path>` on the Hub's `/internal` door, with `body` signed the way erplora.com signs it. */
export const internalPut = (path: string, body: string): Promise<Response> => internalCall('PUT', path, body);
