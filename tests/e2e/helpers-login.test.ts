// @vitest-environment node
// flow: ninguno — e2e harness (hub#1317, hub#1342)
// `login()` (login.ts) against the fake page of helpers-login-fake-page.ts, on the hub's side; its steps on the
// SaaS's sign-in are in helpers-login.saas.test.ts.
//
// The SaaS's jump interrupting its `page.goto` to the hub (hub#1317). A spec that signs an owner up leaves the page on
// the SaaS's launcher, which opens the business it just made by itself once it is ready (the SaaS's LaunchPage.vue,
// «Opening by itself»): the hub's `/auth/login?next=/`, the SaaS's `/hub-login/` and back to the hub's `/`. When that
// falls while `login()` goes to the hub, Playwright throws «interrupted by another navigation», on the jump's way out to
// the SaaS or on its way back into the hub. That is the jump `login()` waits for anyway: it follows it and ends on
// `next`, also when the jump landed elsewhere. Any other error of `page.goto` fails it as before.
//
// The hub's shell taking its time (hub#1342). On a loaded machine the SPA took more than the 30 s a step of the login
// waits (a sixth of the test's 180 s) to mount its shell, with nothing wrong. The shell is waited for as long as the
// test has, and what says it is not coming fails at once: the page threw, a script of it did not load, its document
// answered an error, or it went to an address that is neither the hub nor the SaaS.
import { describe, expect, it } from 'vitest';

// Before ./login: the fake page points saas-sign-in.ts at a mail folder of its own as saas-sign-in.ts loads.
import {
  endsOnNextAtTheSecondTry,
  type Goto,
  HUB,
  inATestOf,
  interrupted,
  LATE,
  outcomeOf,
  pageDoing,
  type Stop,
  target,
  TEST_TIME,
} from './helpers-login-fake-page';
import { login } from './login';
import { OWNER } from './saas-sign-in';
import { SAAS } from './stack';

const hubLogin = `${SAAS}/hub-login/?hub=bar&next=%2F&state=s`;
/** The SaaS's `/hub-login/` of the jump, which posts its code back to the hub a while later. */
const onTheSaas: Stop = { url: hubLogin, for: 5_000 };

describe('login, when the SaaS’s jump interrupts its page.goto to the hub', () => {
  it.each([
    ['out to the SaaS', hubLogin, [onTheSaas, { url: `${HUB}/`, shell: true }]],
    ['back into the hub', `${HUB}/`, [{ url: `${HUB}/`, shell: true }]],
  ])('follows the jump on its way %s and ends on next in the hub', async (_way, by, stops) => {
    const { page, went } = pageDoing([{ error: interrupted(`${HUB}/`, by), stops }]);

    await login(page, HUB, '/', OWNER);

    expect(page.url()).toBe(`${HUB}/`);
    expect(went).toEqual([`${HUB}/`]);
  });

  it('goes on to next once in, when the jump landed elsewhere in the hub', async () => {
    const { page, went } = pageDoing([
      { error: interrupted(`${HUB}/apps`, hubLogin), stops: [onTheSaas, { url: `${HUB}/`, shell: true }] },
      { stops: [{ url: `${HUB}/apps`, shell: true }] },
    ]);

    await login(page, HUB, '/apps', OWNER);

    expect(page.url()).toBe(`${HUB}/apps`);
    expect(went).toEqual([`${HUB}/apps`, `${HUB}/apps`]);
  });
});

describe('login, when page.goto fails otherwise', () => {
  it.each([
    ['interrupted by a navigation that is not the jump (another origin)', interrupted(`${HUB}/`, 'http://other.localhost:8000/'), [{ url: 'http://other.localhost:8000/' }]],
    ['interrupted by a navigation to no address it can read', interrupted(`${HUB}/`, 'not an address'), []],
    [
      'a timeout',
      Object.assign(new Error(`page.goto: Timeout 30000ms exceeded.\nCall log:\n  - navigating to "${HUB}/", waiting until "load"\n`), {
        name: 'TimeoutError',
      }),
      [],
    ],
  ])('fails with that very error, at once: %s', async (_case, error, stops) => {
    const { page, went } = pageDoing([{ error, stops }]);

    await expect(login(page, HUB, '/', OWNER)).rejects.toBe(error);
    expect(went).toEqual([`${HUB}/`]);
  });
});

/** The headers of the hub's pages of a business being prepared, under maintenance or with its database cut: a 503 whose
 *  meta refresh reloads it until the hub answers (base/templates/base/hub_preparing.html and its neighbours). */
const RELOADS_ITSELF = { 'retry-after': '10', 'content-type': 'text/html; charset=utf-8' };

describe('login, when the hub’s shell takes longer than a sixth of the test’s time to mount', () => {
  it.each([
    ['in a test of 180 s, with the hub’s session kept', TEST_TIME, [{ url: target, for: LATE }, { url: target, shell: true }]],
    ['outside a test, with the hub’s session kept', 0, [{ url: target, for: LATE }, { url: target, shell: true }]],
    ['in a test of 180 s, back from the SaaS', TEST_TIME, [onTheSaas, { url: target, for: LATE }, { url: target, shell: true }]],
    [
      'in a test of 180 s, through the 503 of a hub being prepared, which reloads by itself',
      TEST_TIME,
      [{ url: target, status: 503, headers: RELOADS_ITSELF, for: LATE }, { url: target, status: 200 }, { url: target, shell: true }],
    ],
  ])('waits for it and ends on next: %s', async (_case, testTime, stops) => {
    if (testTime > 0) inATestOf(testTime);
    const { page, went, clock, listening } = pageDoing([{ stops }]);

    await login(page, HUB, '/demo/items', OWNER);

    expect(page.url()).toBe(target);
    expect(went).toEqual([target]);
    expect(clock()).toBeGreaterThanOrEqual(LATE);
    expect(listening(), 'listeners left on the page').toBe(0);
  });

  it('fails saying the shell did not show up, once the test’s time is over, when it never mounts', async () => {
    inATestOf(TEST_TIME);
    const { page, clock, listening } = pageDoing([{ stops: [{ url: target }] }]);

    const failure = await outcomeOf(page);

    expect(failure).toMatch(new RegExp(`^Error: login on ${HUB}: .*the hub's shell .*${TEST_TIME} ms \\(at ${target}\\)$`));
    expect(clock()).toBeGreaterThanOrEqual(TEST_TIME);
    expect(listening(), 'listeners left on the page').toBe(0);
  });
});

describe('login, when the hub’s gate sends the page to the SaaS', () => {
  it('waits for the SaaS however long its page takes to load, and for its way back to the hub', async () => {
    inATestOf(TEST_TIME);
    const { page } = pageDoing([
      { stops: [{ url: hubLogin, loads: 40_000, for: 50_000 }, { url: target, for: 1_000 }, { url: target, shell: true }] },
    ]);

    await login(page, HUB, '/demo/items', OWNER);

    expect(page.url()).toBe(target);
  });
});

describe('login, when the hub’s shell is not coming', () => {
  it.each([
    ['the page throws (its boot died)', { stops: [{ url: target, threw: 'boot exploded' }] }, 'boot exploded'],
    ['a script of the page is answered with an error', { stops: [{ url: target, script: { status: 500 } }] }, '500'],
    ['the hub answers its page with an error', { status: 503, stops: [{ url: target }] }, '503'],
    [
      'the hub answers its page with a 503 that never reloads (the plain text of a busy hub)',
      { stops: [{ url: target, status: 503, headers: { 'retry-after': '1', 'content-type': 'text/plain; charset=utf-8' } }] },
      'the hub answered 503',
    ],
    [
      'the hub answers its page with an error page without Retry-After (a 500)',
      { stops: [{ url: target, status: 500, headers: { 'content-type': 'text/html; charset=utf-8' } }] },
      'the hub answered 500',
    ],
    ['the hub sends its page to another address', { stops: [{ url: 'http://other.localhost:8000/there' }] }, 'went to http://other.localhost:8000/there'],
    [
      'the page goes to an address that is neither the hub nor the SaaS',
      { stops: [{ url: target, for: 1_000 }, { url: 'chrome-error://chromewebdata/' }] },
      'went to chrome-error://chromewebdata/',
    ],
    [
      'back from the SaaS, the hub sends the page to the SaaS again (it did not take the session)',
      { stops: [{ url: hubLogin, for: 1_000 }, { url: target, for: 1_000 }, { url: hubLogin }] },
      `went to ${hubLogin}`,
    ],
  ])('fails at once, saying why: %s', async (_case, goto: Goto, why) => {
    inATestOf(TEST_TIME);
    const { page, clock, listening } = pageDoing([goto]);

    const failure = await outcomeOf(page);

    expect(failure).toMatch(new RegExp(`^Error: login on ${HUB}: `));
    expect(failure).toContain(why);
    expect(clock(), 'failed within a few seconds of the page').toBeLessThan(5_000);
    expect(listening(), 'listeners left on the page').toBe(0);
  });

  it('a script that fails on the network (its dev server restarting) is a refused connection: one more try, which ends on next', async () => {
    await endsOnNextAtTheSecondTry([
      { stops: [{ url: target, script: { failure: 'net::ERR_CONNECTION_REFUSED' } }] },
      { stops: [{ url: target, shell: true }] },
    ]);
  });

  it('a script the jump aborts, an error thrown on the SaaS or an iframe gone elsewhere are not the hub’s: it waits for its shell', async () => {
    inATestOf(TEST_TIME);
    const { page } = pageDoing([
      {
        stops: [
          { url: target, script: { failure: 'net::ERR_ABORTED' }, for: 1_000 },
          { url: target, iframe: 'http://video.localhost:8000/embed', for: 1_000 },
          { ...onTheSaas, threw: 'the SaaS’s own' },
          { url: target, for: 1_000 },
          { url: target, shell: true },
        ],
      },
    ]);

    await login(page, HUB, '/demo/items', OWNER);

    expect(page.url()).toBe(target);
  });
});
