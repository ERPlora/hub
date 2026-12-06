// `login()` (login.ts) against a fake page that runs on a clock of its own, so what it does over minutes takes no
// real time: the page, its clock and the folder its SaaS mails the sign-in code to. helpers-login.test.ts tries the
// hub's side of the login on it, and helpers-login.saas.test.ts the SaaS's steps.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { type Page, type TestInfo, test } from '@playwright/test';
import { afterAll, afterEach, beforeAll, expect, vi } from 'vitest';

// The folder the fake SaaS mails its codes to, which saas-sign-in.ts reads as it loads (`MAIL_DIR`). Hoisted above the
// imports, so no import is at hand here: the folder itself is made in `beforeAll`.
const MAIL = vi.hoisted(() => {
  const dir = `${(process.env.TMPDIR ?? '/tmp').replace(/\/?$/, '/')}helpers-login-mail-${process.pid}-${Date.now()}`;
  process.env.E2E_MAIL_DIR = dir;
  return dir;
});

import { login } from './login';
import { OWNER, SAAS_CODE, SAAS_SIGN_IN } from './saas-sign-in';

export const HUB = 'http://bar.localhost:8000';
/** The config's time for a test (playwright.config.ts). */
export const TEST_TIME = 180_000;
/** Later than a sixth of the test's time, the wait each step of the login had. */
export const LATE = 45_000;
/** The page's own clock moves this much at each turn of microtasks. */
const TICK = 100;
/** Where the page's clock stops: a wait still on by then fails, so that a test never spins for ever. */
const CLOCK_END = 3_600_000;

/** Where the page is: its address, whether the hub's shell is up there, how long it stays before going on and how
 *  long its page takes to load (ms), and what happens as it arrives: its document answers `status` (with `headers`), the
 *  page throws `threw`, a script of it `script`, an iframe of it goes to `iframe`, the SaaS `answers`. On the SaaS, the
 *  `form` it shows, the `alert` under it, and `until`: the stop stays until that form is sent, and `for` counts from
 *  then. */
export interface Stop {
  url: string;
  shell?: boolean;
  for?: number;
  status?: number;
  headers?: Record<string, string>;
  threw?: string;
  script?: { status?: number; failure?: string };
  iframe?: string;
  loads?: number;
  form?: SaasForm;
  alert?: string;
  until?: SaasForm;
  answers?: Answer;
}

/** The SaaS's two forms of a password sign-in: the account (`/launch`) and the mailed code (`/verify-email`). */
export type SaasForm = 'sign-in' | 'code';

/** The SaaS's answer to what its form posted: its `status` (with allauth's `errors`), or a request that got none
 *  (`failure`). With `mails`, the SaaS first mails that code to the owner, as it does before answering a sign-in. */
export interface Answer {
  to: SaasForm;
  status?: number;
  errors?: string[];
  failure?: string;
  mails?: string;
}

/** Where each form of the SaaS posts. */
const POSTS_TO: Record<SaasForm, string> = { 'sign-in': SAAS_SIGN_IN, code: SAAS_CODE };

/** The line Django's file backend ends every mail with. */
const MAIL_END = '-'.repeat(79);
let mailed = 0;

/** A mail of the SaaS with `code` for the owner, written to its folder now, as its file backend does. */
function mailCode(code: string): void {
  mailed += 1;
  const message = `Subject: Your sign-in code\nTo: ${OWNER.email}\nContent-Transfer-Encoding: 7bit\n\n${code}\n`;
  writeFileSync(join(MAIL, `${Date.now()}-${mailed}.log`), `${message}${MAIL_END}\n`);
}

/** What one `page.goto` does: it throws `error` (or lands, its document answering `status`, 200 by default) and the
 *  page goes through `stops`, the first one where it is when `page.goto` settles (where it landed, or the navigation
 *  that interrupted it). */
export interface Goto {
  error?: Error;
  status?: number;
  stops: Stop[];
}

/** The error Playwright throws when another navigation commits before the one `page.goto` started. */
export const interrupted = (target: string, by: string): Error =>
  new Error(
    `page.goto: Navigation to "${target}" is interrupted by another navigation to "${by}"\n` +
      `Call log:\n  - navigating to "${target}", waiting until "load"\n`,
  );

/** Playwright's error for a wait that ran out. */
const timedOut = (what: string, timeout: number): Error =>
  Object.assign(new Error(`${what}: Timeout ${timeout}ms exceeded.`), { name: 'TimeoutError' });

type Listener = (payload: unknown) => void;

interface Waiter {
  there: (stop: Stop) => boolean;
  load: boolean;
  what: string;
  timeout: number;
  since: number;
  resolve: () => void;
  reject: (error: Error) => void;
}

/**
 * A page whose `page.goto` calls do `gotos` in turn. Its clock moves `TICK` ms at each turn of microtasks while it has
 * somewhere to go or something waits on it: a stop is left once its `for` is over, and each wait settles once the page
 * is where it waits for, or fails as Playwright's would once its `timeout` (0: none) is over. Microtasks, never a timer:
 * nothing is left armed when the test ends (vitest.setup.ts). No cookies: nothing is kept between logins. What `login()`
 * types is kept in `typed`, and which of the SaaS's forms it sent in `sent`.
 */
export function pageDoing(gotos: Goto[]) {
  let now = 0;
  let at: Stop = { url: 'about:blank' };
  let leaves = 0;
  let loaded = 0;
  let ahead: Stop[] = [];
  let running = false;
  const went: string[] = [];
  const typed: string[] = [];
  const sent: SaasForm[] = [];
  const waiting = new Set<Waiter>();
  const listeners = new Map<string, Set<Listener>>();
  const mainFrame = { url: () => at.url };
  type Kind = 'document' | 'script' | 'fetch';
  type FakeResponse = ReturnType<typeof response>;
  /** Every answer of the SaaS to a form, in order: what `page.waitForResponse` looks through. */
  const answers: FakeResponse[] = [];

  const emit = (event: string, payload: unknown): void => {
    for (const listener of [...(listeners.get(event) ?? [])]) listener(payload);
  };
  const request = (url: string, kind: Kind, failure?: string) => ({
    url: () => url,
    method: () => (kind === 'fetch' ? 'POST' : 'GET'),
    resourceType: () => kind,
    isNavigationRequest: () => kind === 'document',
    frame: () => mainFrame,
    failure: () => (failure === undefined ? null : { errorText: failure }),
  });
  const response = (url: string, kind: Kind, status: number, headers: Record<string, string> = {}, body: unknown = {}) => ({
    url: () => url,
    status: () => status,
    headers: () => headers,
    ok: () => status < 400,
    request: () => request(url, kind),
    json: async () => body,
    text: async () => JSON.stringify(body),
  });
  const answer = ({ to, status = 200, errors, failure, mails }: Answer): void => {
    if (mails !== undefined) mailCode(mails);
    if (failure !== undefined) {
      emit('requestfailed', request(POSTS_TO[to], 'fetch', failure));
      return;
    }
    const body = errors ? { status, errors: errors.map((message) => ({ message })) } : { status, data: {} };
    const answered = response(POSTS_TO[to], 'fetch', status, { 'content-type': 'application/json' }, body);
    answers.push(answered);
    emit('response', answered);
  };
  const arrive = (stop: Stop, status = stop.status): void => {
    const moved = stop.url !== at.url;
    at = stop;
    leaves = stop.until ? Number.POSITIVE_INFINITY : now + (stop.for ?? 0);
    loaded = now + (stop.loads ?? 0);
    if (moved) emit('framenavigated', mainFrame);
    if (stop.iframe !== undefined) emit('framenavigated', { url: () => stop.iframe });
    if (status !== undefined) emit('response', response(stop.url, 'document', status, stop.headers));
    if (stop.script?.status !== undefined) emit('response', response(`${HUB}/static/main.js`, 'script', stop.script.status));
    if (stop.script?.failure !== undefined) emit('requestfailed', request(`${HUB}/static/main.js`, 'script', stop.script.failure));
    if (stop.threw !== undefined) emit('pageerror', new Error(stop.threw));
    if (stop.answers !== undefined) answer(stop.answers);
  };
  /** `form` sent: a stop that stays until then goes on `for` ms later. */
  const send = (form: SaasForm): void => {
    sent.push(form);
    if (at.until === form) leaves = now + (at.for ?? 0);
  };
  const settle = (waiter: Waiter): void => {
    if (waiter.there(at) && (!waiter.load || now >= loaded)) {
      waiting.delete(waiter);
      waiter.resolve();
    } else if (waiter.timeout > 0 && now >= waiter.since + waiter.timeout) {
      waiting.delete(waiter);
      waiter.reject(timedOut(waiter.what, waiter.timeout));
    } else if (now >= CLOCK_END) {
      waiting.delete(waiter);
      waiter.reject(new Error(`${waiter.what}: the fake page's clock stopped at ${CLOCK_END} ms with it still waiting`));
    }
  };
  const tick = (): void => {
    now += TICK;
    if (ahead.length > 0 && now >= leaves) arrive(ahead.shift() as Stop);
    for (const waiter of [...waiting]) settle(waiter);
    if (waiting.size > 0 || (ahead.length > 0 && now < CLOCK_END)) queueMicrotask(tick);
    else running = false;
  };
  const run = (): void => {
    if (running) return;
    running = true;
    queueMicrotask(tick);
  };
  const until = (there: (stop: Stop) => boolean, what: string, timeout = 30_000, load = false): Promise<void> =>
    new Promise((resolve, reject) => {
      waiting.add({ there, load, what, timeout, since: now, resolve, reject });
      run();
    });

  const page = {
    context: () => ({ cookies: async () => [], addCookies: async () => undefined }),
    async goto(url: string) {
      went.push(url);
      const doing = gotos.shift();
      if (!doing) throw new Error(`page.goto(${url}): not expected`);
      const [first, ...rest] = doing.stops;
      ahead = rest;
      if (first) arrive(first, doing.error ? first.status : (first.status ?? doing.status ?? 200));
      run();
      if (doing.error) throw doing.error;
      return response(at.url, 'document', doing.status ?? 200);
    },
    waitForURL: (url: string | ((url: URL) => boolean), options: { timeout?: number; waitUntil?: string } = {}) =>
      until(
        (stop) => (typeof url === 'string' ? stop.url === url : url(new URL(stop.url))),
        'page.waitForURL',
        options.timeout,
        (options.waitUntil ?? 'load') === 'load',
      ),
    waitForResponse: (match: (answered: FakeResponse) => boolean, options: { timeout?: number } = {}) => {
      const from = answers.length;
      const heard = (): FakeResponse | undefined => answers.slice(from).find(match);
      return until(() => heard() !== undefined, 'page.waitForResponse', options.timeout).then(() => heard() as FakeResponse);
    },
    // The hub's shell (`topbarApps`), and the alerts the SaaS shows under its form.
    locator: () => ({
      first: () => ({
        waitFor: (options: { timeout?: number } = {}) => until((stop) => stop.shell === true, 'locator.waitFor', options.timeout),
      }),
      allInnerTexts: async () => (at.alert === undefined ? [] : [at.alert]),
    }),
    // The SaaS's two forms, shown where a stop says so: their fields, their code input and their submit.
    getByTestId: (id: string) => {
      const form = ({ 'login-form': 'sign-in', 'verify-email-form': 'code' } as const)[id as 'login-form' | 'verify-email-form'];
      if (form === undefined) throw new Error(`getByTestId(${id}): not expected`);
      const input = { fill: async (value: string) => void typed.push(value) };
      return {
        waitFor: (options: { timeout?: number } = {}) => until((stop) => stop.form === form, 'locator.waitFor', options.timeout),
        getByTestId: () => ({ locator: () => input, click: async () => send(form) }),
        locator: () => ({ count: async () => 1, nth: () => input, first: () => input }),
      };
    },
    url: () => at.url,
    mainFrame: () => mainFrame,
    on(event: string, listener: Listener) {
      listeners.set(event, (listeners.get(event) ?? new Set()).add(listener));
      return page;
    },
    off(event: string, listener: Listener) {
      listeners.get(event)?.delete(listener);
      return page;
    },
  };
  const listening = (): number => [...listeners.values()].reduce((count, set) => count + set.size, 0);
  return { page: page as unknown as Page, went, typed, sent, clock: () => now, listening };
}

/** `login()` run inside a Playwright test whose time is `timeout` ms, as `test.info()` tells it. */
export function inATestOf(timeout: number): void {
  vi.spyOn(test, 'info').mockReturnValue({ timeout } as unknown as TestInfo);
}

beforeAll(() => {
  mkdirSync(MAIL, { recursive: true });
});

afterEach(() => {
  vi.restoreAllMocks();
  // A mail left here would be within `MAIL_CLOCK_SLACK` of the next test's sign-in, and read as its own.
  for (const name of readdirSync(MAIL)) rmSync(join(MAIL, name));
});

afterAll(() => {
  rmSync(MAIL, { recursive: true, force: true });
});

export const target = `${HUB}/demo/items`;

/** What `login()` on `/demo/items` ends in: «signed in», or the error it threw, as text. */
export const outcomeOf = (page: Page): Promise<string> =>
  login(page, HUB, '/demo/items', OWNER).then(
    () => 'signed in',
    (error: unknown) => String(error),
  );

/** `login()` on `/demo/items` in a test of 180 s, through `gotos`: its first try fails on the network, the second ends on next. */
export async function endsOnNextAtTheSecondTry(gotos: Goto[]): Promise<void> {
  inATestOf(TEST_TIME);
  const { page, went, listening } = pageDoing(gotos);

  await login(page, HUB, '/demo/items', OWNER);

  expect(page.url()).toBe(target);
  expect(went).toEqual([target, target]);
  expect(listening(), 'listeners left on the page').toBe(0);
}
