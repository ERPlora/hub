// The SaaS's side of a login: the accounts a spec signs in with, its sign-in form and the code it mails, read from
// the run's mail folder.
import type { Page, Request as PageRequest, Response as PageResponse } from '@playwright/test';

import { alongTheTrip, loginTimeout, type TripWatch, watchTrip } from './login-trip';
import { mailDirFrom, readMailCode } from './mail';
import { REPO_DIR } from './paths';
import { SAAS } from './stack';

/** A SaaS account: what its sign-in page asks for. */
export interface Credentials {
  email: string;
  password: string;
}
/** The demo customer account in the SaaS (`saas … demo_seed`): owner of hubs `a` and `b`. */
export const OWNER: Credentials = { email: 'owner@example.com', password: 'owner' };
/** The demo employee in the SaaS (`demo_seed`): `hub_employee` of `a` and `b`, views Demo only. */
export const EMPLOYEE: Credentials = { email: 'employee@example.com', password: 'employee' };
/** Where the local SaaS writes its mails (Django's file backend): `saas/.mail` beside the Hub, or `E2E_MAIL_DIR`. */
export const MAIL_DIR = mailDirFrom(process.env, REPO_DIR);
/** Slack between our clock and the mail file's modification time, in ms. */
export const MAIL_CLOCK_SLACK = 50;

/** Where the SaaS's sign-in form posts the account (allauth.headless). */
export const SAAS_SIGN_IN = `${SAAS}/_allauth/browser/v1/auth/login`;
/** Where the SaaS's code form posts the code it mailed (allauth.headless). */
export const SAAS_CODE = `${SAAS}/_allauth/browser/v1/auth/code/confirm`;

/**
 * The SaaS's answer to what the page posts to `url` from now on, taken before the post goes: `answered` is Playwright's
 * wait for it, and `dropped` rejects with `unanswered(failure)` when the post gets no answer at all (its request failed:
 * the SaaS dropped the connection or refused it). Neither is left unhandled when the login fails before waiting on them.
 */
function answerTo(page: Page, url: string, timeout: number, unanswered: (failure: string) => Error) {
  const posted = (request: PageRequest): boolean => request.method() === 'POST' && request.url() === url;
  const answered = page.waitForResponse((response) => posted(response.request()), { timeout });
  let stop = (): void => undefined;
  const dropped = new Promise<never>((_, reject) => {
    const failed = (request: PageRequest): void => {
      if (posted(request)) reject(unanswered(request.failure()?.errorText ?? 'no answer'));
    };
    page.on('requestfailed', failed);
    stop = () => page.off('requestfailed', failed);
  });
  answered.catch(() => undefined);
  dropped.catch(() => undefined);
  return { answered, dropped, stop };
}

/** What the SaaS said in its answer (allauth's `errors`), as `: «…»` for an error message; nothing if it said nothing. */
async function saidIn(response: PageResponse): Promise<string> {
  const body: unknown = await response.json().catch(() => undefined);
  const errors = (body as { errors?: { message?: unknown }[] } | undefined)?.errors ?? [];
  const text = errors
    .map((error) => (typeof error.message === 'string' ? error.message.trim() : ''))
    .filter(Boolean)
    .join(' / ');
  return text ? `: «${text}»` : '';
}

/**
 * The SaaS's sign-in form (`/launch`) and then, when the SaaS asks for it, the code it mailed (`/verify-email`); done
 * once the SaaS has taken the code, or signed in without one. Each step goes on the SaaS's own answer. To the sign-in,
 * a 401 asks for the code (allauth: the mailed code pending) and a 2xx signs in; to the code, a 2xx takes it. Any other
 * answer fails at once with what the SaaS said: a 4xx is the SaaS turning it down («code rejected» for the code), a 5xx
 * the SaaS failing on it. A post that gets no answer at all (dropped, refused) fails at once too, as the network error it
 * is, which `login` tries again; one still waiting when the test's time runs out is the wait Playwright names. The mail
 * with the code is read once, when the code form shows: the SaaS writes it before it answers the sign-in.
 */
export async function signInWithCode(
  page: Page,
  origin: string,
  credentials: Credentials,
  trip: TripWatch,
  timeout: number,
): Promise<void> {
  const form = page.getByTestId('login-form');
  await form.getByTestId('login-email').locator('input').fill(credentials.email);
  await form.getByTestId('login-password').locator('input').fill(credentials.password);
  // Taken before the submit: the mail is written while the SaaS answers it.
  const since = Date.now() - MAIL_CLOCK_SLACK;
  const signIn = answerTo(page, SAAS_SIGN_IN, timeout, (failure) => new Error(`login on ${origin}: the SaaS did not answer the sign-in (${failure})`));
  let signedIn: PageResponse;
  try {
    await form.getByTestId('login-submit').click();
    signedIn = await alongTheTrip(page, origin, trip, signIn.answered, {
      refused: signIn.dropped,
      timedOut: () => `sign-in form sent, but the SaaS did not answer it within ${timeout} ms`,
    });
  } finally {
    signIn.stop();
  }
  const status = signedIn.status();
  if (status >= 500) throw new Error(`login on ${origin}: the SaaS failed on the sign-in, it answered ${status}${await saidIn(signedIn)}`);
  if (status >= 400 && status !== 401) {
    throw new Error(`login on ${origin}: the SaaS turned the sign-in down, it answered ${status}${await saidIn(signedIn)}`);
  }
  if (status !== 401) return;

  const codeForm = page.getByTestId('verify-email-form');
  await alongTheTrip(page, origin, trip, codeForm.waitFor({ state: 'visible', timeout }), {
    timedOut: () => `the SaaS asked for the code, but /verify-email did not come within ${timeout} ms (at ${page.url()})`,
  });
  // The SaaS mails the code before it answers the sign-in: not there now, it never will be.
  const code = await readMailCode({ dir: MAIL_DIR, to: credentials.email, since, timeout: 0 }).catch((error: unknown) => {
    throw new Error(
      `login on ${origin}: mail not found, though the SaaS asked for the code it mails before answering the sign-in: ${error instanceof Error ? error.message : String(error)}`,
    );
  });
  // `CodeField` is one input today; six one-digit inputs would take a digit each.
  const inputs = codeForm.locator('input:not([type=hidden])');
  const count = await inputs.count();
  if (count >= code.length) {
    for (const [i, digit] of [...code].entries()) await inputs.nth(i).fill(digit);
  } else {
    await inputs.first().fill(code);
  }
  const which = () => `(code ${code} for ${credentials.email}, at ${page.url()})`;
  const taken = answerTo(page, SAAS_CODE, timeout, (failure) => new Error(`login on ${origin}: the SaaS did not answer the code (${failure}) ${which()}`));
  let answer: PageResponse;
  try {
    await codeForm.getByTestId('verify-email-submit').click();
    answer = await alongTheTrip(page, origin, trip, taken.answered, {
      refused: taken.dropped,
      timedOut: () => `the SaaS did not answer the code within ${timeout} ms ${which()}`,
    });
  } finally {
    taken.stop();
  }
  if (answer.status() >= 500) {
    throw new Error(`login on ${origin}: the SaaS failed on the code, it answered ${answer.status()} ${which()}${await saidIn(answer)}`);
  }
  if (answer.status() >= 400) {
    throw new Error(`login on ${origin}: code rejected, the SaaS answered ${answer.status()} ${which()}${await saidIn(answer)}`);
  }
}

/** erplora.com's sign-in form on view filled with `credentials` (and its mailed code), on its way back to `origin`. */
export async function signInOnView(page: Page, origin: string, credentials: Credentials): Promise<void> {
  const trip = watchTrip(page, origin);
  try {
    await signInWithCode(page, origin, credentials, trip, loginTimeout());
  } finally {
    trip.stop();
  }
}
