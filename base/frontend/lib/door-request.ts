// A request to one of the way in's Django views (`/auth/pin`, `/auth/badge`, `/auth/entry`): not operations, because
// they open a session. JSON in and out, with the CSRF token as the SPA's own requests carry it.
import { ApiError, parseErrorEnvelope, readCookie, readSpaConfig } from '@erplora/ui/sdk';

import { sessionDoorFetch } from './sign-out';

export interface DoorCall {
  method: 'GET' | 'POST' | 'DELETE';
  path: string;
  body?: Record<string, string>;
}

/** The page and the fetch the request goes through: the SPA's own unless a test gives its own. */
export interface DoorContext {
  doc?: Document;
  fetcher?: typeof fetch;
}

/** The view's JSON answer (an empty one when it is not JSON); a refusal throws the envelope's ApiError, with
 *  `details.retry_after` when it says how long to wait (`Retry-After`). */
export async function doorRequest(
  { method, path, body }: DoorCall,
  { doc = document, fetcher = sessionDoorFetch }: DoorContext = {},
): Promise<Record<string, unknown>> {
  const config = readSpaConfig(doc);
  const response = await fetcher(path, {
    method,
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      [config.csrfHeader]: readCookie(doc.cookie, config.csrfCookieName) ?? '',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) {
    const error = parseErrorEnvelope(response.status, text);
    const wait = Number(response.headers.get('Retry-After'));
    if (!Number.isFinite(wait) || wait <= 0) throw error;
    throw new ApiError(error.status, error.code, error.message, error.fields, { ...error.details, retry_after: wait });
  }
  try {
    const answer: unknown = JSON.parse(text);
    return typeof answer === 'object' && answer !== null ? (answer as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
