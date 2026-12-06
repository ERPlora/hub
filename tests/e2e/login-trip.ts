// A login's trip through the SaaS, watched step by step: what says it will not get back to the hub's shell fails it
// at once, saying why, and every step waits as long as the test has.
import { type Frame, type Page, type Request as PageRequest, type Response as PageResponse, test } from '@playwright/test';

import { HELD_QUESTION } from './landing';
import { SAAS } from './stack';
import { MY_APPS_DOOR } from './topbar';

/** What each wait of `login` lasts outside a test, or in one with no time limit, in ms: the config's test time. */
const LOGIN_DEFAULT = 180_000;

/** The SaaS's page that says why it refused a sign-in or a jump to a hub (`?code=not_a_member`, `too_many`…): nothing goes on from there by itself. */
const SAAS_REFUSED = '/login/error';

/** The running test's (or hook's) time limit, in ms; 0 outside a test or hook, as with no limit. */
export function runningTimeout(): number {
  try {
    return test.info().timeout;
  } catch {
    // `test.info()` throws outside a test or a hook: there is no time limit to follow.
    return 0;
  }
}

/**
 * How long each wait of `login` lasts, in ms: the running test's whole time (`LOGIN_DEFAULT` outside a test or in one
 * with no limit), never a share of it. Every step comes as fast as the machine runs: on a loaded one the SPA took more
 * than a sixth of the config's 180 s to mount the hub's shell (hub#1342), and the SaaS as long to answer the sign-in or
 * the code (hub#1370), with nothing wrong. What says a step is not coming fails at once instead (`watchTrip`,
 * `shellOrSaas`, `alongTheTrip`); a step that never comes, without any of that, runs into the test's own limit, which
 * then names its wait.
 */
export function loginTimeout(): number {
  return runningTimeout() || LOGIN_DEFAULT;
}

/** Chromium's failure of a request the page itself dropped, as it does with what is loading when it navigates away. */
const ABORTED = 'net::ERR_ABORTED';

/**
 * Whether the hub's answer to a page is one that reloads by itself until the hub answers: the pages of a business being
 * prepared, under maintenance or with its database cut are HTML with `Retry-After` and a meta refresh
 * (`base/templates/base/hub_preparing.html` and its neighbours). The plain text of a busy hub never reloads.
 */
const reloadsItself = (response: PageResponse): boolean => {
  const headers = response.headers();
  return headers['retry-after'] !== undefined && (headers['content-type'] ?? '').startsWith('text/html');
};

/** What `watchTrip` gives `login`: the first sign it saw that the trip will not get to the hub's shell. */
export interface TripWatch {
  /** Rejects with that sign, at once if it came already; never settles while none comes. */
  failed(): Promise<never>;
  /** Forgets the sign seen so far: another try of the trip starts over. */
  restart(): void;
  /** Stops listening to the page. */
  stop(): void;
}

/** The site of the trip `url` is on: the hub at `origin`, the SaaS, or neither. */
function siteOf(url: string, origin: string): 'hub' | 'saas' | undefined {
  const where = URL.canParse(url) ? new URL(url).origin : '';
  if (where === origin) return 'hub';
  return where === SAAS ? 'saas' : undefined;
}

/**
 * Listens to `page` for what says the login on the hub at `origin` will not get to its shell, while `login` runs. On the
 * hub: the page threw (`pageerror`: its boot died), one of its scripts did not load (it failed, or was answered with an
 * error: the SPA never starts), or its document was answered with an error that does not reload by itself (a 500, the
 * 503 of a busy hub; not `reloadsItself`). On the SaaS: its document was answered with an error, or one of its scripts
 * failed on the network (its SPA never starts either). Not an error the SaaS's page throws, nor a script of the SaaS
 * answered with an error (its dev server answers 504 to a dependency it has just optimized again, and the page reloads
 * by itself), nor, anywhere, a script the page drops itself as it navigates away (`ABORTED`).
 */
export function watchTrip(page: Page, origin: string): TripWatch {
  let seen: Error | undefined;
  let tell: ((error: Error) => void) | undefined;
  const saw = (why: string, site: 'hub' | 'saas'): void => {
    if (seen) return;
    const so = site === 'hub' ? "so the hub's shell will not show up" : 'so the SaaS will not send the page back to the hub';
    seen = new Error(`login on ${origin}: ${why}, ${so}`);
    tell?.(seen);
  };
  const at = () => siteOf(page.url(), origin);
  const threw = (error: Error): void => {
    if (at() === 'hub') saw(`the page threw «${error.message}» at ${page.url()}`, 'hub');
  };
  const answered = (response: PageResponse): void => {
    const request = response.request();
    if (response.status() < 400) return;
    if (request.isNavigationRequest()) {
      const site = siteOf(response.url(), origin);
      if (request.frame() === page.mainFrame() && site !== undefined && !reloadsItself(response)) {
        saw(`the ${site === 'hub' ? 'hub' : 'SaaS'} answered ${response.status()} to ${response.url()}`, site);
      }
    } else if (request.resourceType() === 'script' && at() === 'hub') {
      saw(`a script of ${page.url()} was answered ${response.status()} (${response.url()})`, 'hub');
    }
  };
  const dropped = (request: PageRequest): void => {
    const failure = request.failure()?.errorText;
    const site = at();
    if (request.resourceType() !== 'script' || failure === undefined || failure === ABORTED || site === undefined) return;
    saw(`a script of ${page.url()} did not load, ${failure} (${request.url()})`, site);
  };
  page.on('pageerror', threw);
  page.on('response', answered);
  page.on('requestfailed', dropped);
  return {
    failed: () =>
      new Promise<never>((_, reject) => {
        if (seen) reject(seen);
        else tell = reject;
      }),
    restart: () => {
      seen = undefined;
      tell = undefined;
    },
    stop: () => {
      page.off('pageerror', threw);
      page.off('response', answered);
      page.off('requestfailed', dropped);
    },
  };
}

/** Playwright's error for a wait that ran out of time. */
const isTimeout = (error: unknown): boolean => error instanceof Error && error.name === 'TimeoutError';

/**
 * Waits for the hub at `origin` to mount its shell in `page` (`topbarApps` attached), or to ask before an entry
 * (landing.ts): `'hub'`. With `orSaas`, the SaaS is an answer too, as soon as it is there (`'saas'`: sent to sign in). It waits
 * as long as the test has (`loginTimeout`), and fails at once on what says the shell is not coming: what `trip` saw, or
 * the page at an address that is neither this hub nor, with `orSaas`, the SaaS (Chrome's error page among them).
 *
 * Where the page goes is followed by listening (`framenavigated`), never by another wait of Playwright's: the shell's
 * is the one pending, so when the test's time runs out first it is the one Playwright names (it names a pending
 * `page.waitForURL` before a locator's wait).
 */
export async function shellOrSaas(
  page: Page,
  origin: string,
  trip: TripWatch,
  options: { orSaas?: boolean } = {},
): Promise<'hub' | 'saas'> {
  const timeout = loginTimeout();
  let went: (url: string) => void = () => undefined;
  const onSaas = new Promise<'saas'>((resolve, reject) => {
    went = (url) => {
      const site = siteOf(url, origin);
      if (options.orSaas && site === 'saas') resolve('saas');
      else if (site !== 'hub') {
        reject(new Error(`login on ${origin}: the page went to ${url}, which is not this hub, so its shell will not show up`));
      }
    };
  });
  const followed = (frame: Frame): void => {
    if (frame === page.mainFrame()) went(frame.url());
  };
  page.on('framenavigated', followed);
  went(page.url());
  try {
    const shell = page
      .locator(`${MY_APPS_DOOR}, ${HELD_QUESTION}`)
      .first()
      .waitFor({ state: 'attached', timeout })
      .then(
        () => 'hub' as const,
        (error: unknown) => {
          if (!isTimeout(error)) throw error;
          const what = options.orSaas ? "neither the SaaS nor the hub's shell" : "the hub's shell";
          throw new Error(`login on ${origin}: ${what} showed up within ${timeout} ms (at ${page.url()})`);
        },
      );
    return await Promise.race([trip.failed(), onSaas, shell]);
  } finally {
    page.off('framenavigated', followed);
  }
}

/** What a step of the trip through the SaaS needs besides its wait (`alongTheTrip`). */
interface Along {
  /** What it fails with when its wait runs out of its own time (outside a test, or in one with no limit). */
  timedOut: () => string;
  /** Rejects with what says the step is not coming. */
  refused?: Promise<never>;
}

/**
 * One step of the trip through the SaaS: `step`, the one wait of Playwright's pending while it runs, so that when the
 * test's time runs out first it is the one Playwright names; with `back`, the page arriving at an address `back` takes
 * ends it too (`'back'`). It waits as long as `step` does, and fails at once on what says the step is not coming: what
 * `trip` saw, `refused`, the page at an address that is neither this hub nor the SaaS (Chrome's error page among
 * them), or the page on the SaaS's own error page (`SAAS_REFUSED`), where it refused the sign-in or the jump.
 */
export async function alongTheTrip<T>(page: Page, origin: string, trip: TripWatch, step: Promise<T>, options: Along): Promise<T>;
export async function alongTheTrip<T>(
  page: Page,
  origin: string,
  trip: TripWatch,
  step: Promise<T>,
  options: Along & { back: (url: URL) => boolean },
): Promise<T | 'back'>;
export async function alongTheTrip<T>(
  page: Page,
  origin: string,
  trip: TripWatch,
  step: Promise<T>,
  options: Along & { back?: (url: URL) => boolean },
): Promise<T | 'back'> {
  let leave = (): void => undefined;
  const moved = new Promise<'back'>((resolve, reject) => {
    const went = (url: string): void => {
      if (URL.canParse(url) && options.back?.(new URL(url))) resolve('back');
      else if (siteOf(url, origin) === undefined) {
        reject(new Error(`login on ${origin}: the page went to ${url}, which is neither this hub nor the SaaS, so the login will not get back`));
      } else if (siteOf(url, origin) === 'saas' && new URL(url).pathname === SAAS_REFUSED) {
        reject(new Error(`login on ${origin}: the SaaS stopped the login on its error page ${url}`));
      }
    };
    const followed = (frame: Frame): void => {
      if (frame === page.mainFrame()) went(frame.url());
    };
    page.on('framenavigated', followed);
    leave = () => page.off('framenavigated', followed);
    went(page.url());
  });
  const waited = step.catch((error: unknown) => {
    throw isTimeout(error) ? new Error(`login on ${origin}: ${options.timedOut()}`) : error;
  });
  try {
    return await Promise.race([waited, moved, trip.failed(), ...(options.refused ? [options.refused] : [])]);
  } finally {
    leave();
  }
}
