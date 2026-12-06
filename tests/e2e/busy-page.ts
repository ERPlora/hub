// Opening a page of a business of the stack. Its businesses run with Free's limits (one transaction at once,
// `base.tenancy.limits`): with the machine loaded, the screen before can still hold that place, and the hub answers the
// page 503 «Too many requests. Try again in a moment.» in plain text, with `Retry-After`. That answer ran nothing, so the
// page is opened again after the pause, a few times, as `api` does with a request; a business that stays busy fails,
// saying so. Any other answer is the caller's, also the 503 page of a business being prepared, which reloads by itself.
import type { Response } from '@playwright/test';

import { withRetry } from './retry';

/** Tries in all, the first included, and the pause between them: the server's `Retry-After`. */
const TRIES = 6;
const PAUSE_MS = 1000;

class HubStillBusy extends Error {
  override name = 'HubStillBusy';
}

type Answer = Pick<Response, 'status' | 'headers'>;

const busy = (answer: Answer | null): boolean =>
  answer?.status() === 503 && (answer.headers()['content-type'] ?? '').startsWith('text/plain');

/** `url` opened in `page`, again while the business answers it is busy; its answer. */
export async function openWhenFree<A extends Answer>(
  page: { goto: (url: string) => Promise<A | null> },
  url: string,
  { sleep }: { sleep?: (ms: number) => Promise<void> } = {},
): Promise<A | null> {
  return withRetry(
    async (attempt) => {
      const answer = await page.goto(url);
      if (busy(answer)) throw new HubStillBusy(`${url}: the hub was still busy after ${attempt} tries, ${PAUSE_MS} ms apart`);
      return answer;
    },
    { attempts: TRIES, isRetryable: (error) => error instanceof HubStillBusy, delayMs: PAUSE_MS, sleep },
  );
}
