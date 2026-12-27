// After a deploy an open page still asks for the old file of a piece it loads on demand, and the server answers 404.
// What a test of that recovery (`reloadAfresh` of @erplora/ui/shell) stubs: the error the browser throws for such a
// file, the page loading again, and the server's answer to the check before it. The test unstubs them after it
// (`vi.unstubAllGlobals()`).
import { vi } from 'vitest';

/** What the browser throws when the file `url` of a piece loaded on demand never arrived. */
export const lostFile = (url: string): TypeError => new TypeError(`Failed to fetch dynamically imported module: ${url}`);

/** The page's `location.reload`, stubbed: the spy that hears the page load again. */
export function stubReload() {
  const reload = vi.fn();
  vi.stubGlobal('location', { ...window.location, href: window.location.href, reload });
  return reload;
}

/** The server answers the check with `status` (404: the deploy took the file away); the spy of `fetch`. */
export function serverAnswers(status: number) {
  const fetch = vi.fn(async (): Promise<Response> => ({ status }) as Response);
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

/** Nothing answers the check (offline); the spy of `fetch`, which a test can make answer later. */
export function serverSilent() {
  const fetch = vi.fn(async (): Promise<Response> => Promise.reject(new TypeError('Failed to fetch')));
  vi.stubGlobal('fetch', fetch);
  return fetch;
}
