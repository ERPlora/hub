// @vitest-environment node
// flow: ninguno — e2e harness (hub#1370)
// `login()` (login.ts) against the fake page of helpers-login-fake-page.ts, through the SaaS's sign-in; the jump
// to the hub and the hub's shell are in helpers-login.test.ts.
//
// The SaaS taking its time at a step of its sign-in (hub#1370): its form, its answer to the sign-in and the code form,
// its answer to the code and the way back to the hub. Each is waited for as long as the test has, and what says it is
// not coming fails at once: the SaaS's answer to the sign-in or to the code (turned down, failed, or a request that got
// no answer), a code asked for with no mail written, its document answering an error, or the page going elsewhere.
import { describe, expect, it, vi } from 'vitest';

import { keepRealClock } from '../../vitest.clock';
// Before ./login: the fake page points saas-sign-in.ts at a mail folder of its own as saas-sign-in.ts loads.
import {
  type Answer,
  endsOnNextAtTheSecondTry,
  HUB,
  inATestOf,
  LATE,
  outcomeOf,
  pageDoing,
  type SaasForm,
  type Stop,
  target,
  TEST_TIME,
} from './helpers-login-fake-page';
import { login } from './login';
import { OWNER } from './saas-sign-in';
import { SAAS } from './stack';

// The code is read from the mails written on disk since the sign-in began: by the files' own clock.
keepRealClock();

const launch = `${SAAS}/launch?next=%2Fhub-login%2F`;
const verifyEmail = `${SAAS}/verify-email?next=%2Fhub-login%2F`;
/** The SaaS's `/hub-login/` once the account is signed in there: it posts its one-time code back to the hub. */
const handBack = `${SAAS}/hub-login/?hub=bar&next=%2Fdemo%2Fitems&state=s`;
/** The SaaS's page that says why it refused a sign-in or a jump to a hub: nothing goes on from there by itself. */
const refusedJump = (code: string): string => `${SAAS}/login/error?code=${code}`;
/** The code the fake SaaS mails at each sign-in. */
const MAILED = '424242';

/** The SaaS's steps of a sign-in with the form and the mailed code, in order. */
type SaasStep = 'form' | 'sign-in answer' | 'code form' | 'code answer' | 'way back';

/**
 * The trip through the SaaS's sign-in, each step coming `late[step]` ms after the one before (at once unless told), with
 * the SaaS answering the sign-in 401 (the mailed code pending, after mailing it) and the code 200 unless `answering`
 * says otherwise. `upTo` ends the trip there: the page stays on that step's stop.
 */
function signingIn(
  late: Partial<Record<SaasStep, number>> = {},
  answering: Partial<Record<SaasForm, Answer>> = {},
  upTo?: SaasStep,
): Stop[] {
  const steps: [SaasStep, Stop][] = [
    ['form', { url: launch, for: late.form ?? 0 }],
    ['sign-in answer', { url: launch, form: 'sign-in', until: 'sign-in', for: late['sign-in answer'] ?? 0 }],
    [
      'code form',
      {
        url: launch,
        form: 'sign-in',
        answers: answering['sign-in'] ?? { to: 'sign-in', status: 401, mails: MAILED },
        for: late['code form'] ?? 0,
      },
    ],
    ['code answer', { url: verifyEmail, form: 'code', until: 'code', for: late['code answer'] ?? 0 }],
    ['way back', { url: verifyEmail, form: 'code', answers: answering.code ?? { to: 'code', status: 200 } }],
  ];
  const end = upTo === undefined ? steps.length : steps.findIndex(([step]) => step === upTo) + 1;
  const trip = steps.slice(0, end).map(([, stop]) => stop);
  if (upTo !== undefined) return trip;
  return [...trip, { url: handBack, for: late['way back'] ?? 0 }, { url: target, for: 0 }, { url: target, shell: true }];
}

describe('login, when the SaaS takes longer than a sixth of the test’s time at one of its steps', () => {
  it.each([
    ['its sign-in form shows', signingIn({ form: LATE })],
    ['it answers the sign-in', signingIn({ 'sign-in answer': LATE })],
    ['its code form shows, once it has answered the sign-in', signingIn({ 'code form': LATE })],
    ['it answers the code', signingIn({ 'code answer': LATE })],
    ['the way back to the hub, once it has taken the code', signingIn({ 'way back': LATE })],
  ])('waits for it and signs in with the mailed code: %s', async (_case, stops) => {
    inATestOf(TEST_TIME);
    const { page, typed, sent, clock, listening } = pageDoing([{ stops }]);

    await login(page, HUB, '/demo/items', OWNER);

    expect(page.url()).toBe(target);
    expect(sent).toEqual(['sign-in', 'code']);
    expect(typed).toEqual([OWNER.email, OWNER.password, MAILED]);
    expect(clock()).toBeGreaterThanOrEqual(LATE);
    expect(listening(), 'listeners left on the page').toBe(0);
  });

  it.each([
    ['signed in there already, it sends the page back to the hub', [{ url: handBack, for: LATE }, { url: target }, { url: target, shell: true }]],
    [
      'on its sign-in page, signed in there already, it sends the page back to the hub without its form',
      [{ url: launch, for: LATE }, { url: target }, { url: target, shell: true }],
    ],
    [
      'back from the SaaS, the hub’s page takes its time to load',
      [{ url: launch, for: 1_000 }, { url: target, loads: LATE, for: LATE }, { url: target, shell: true }],
    ],
    [
      'it signs in without asking for a code and sends the page back to the hub',
      [
        ...signingIn({}, {}, 'sign-in answer'),
        { url: launch, form: 'sign-in', answers: { to: 'sign-in', status: 200 }, for: LATE } satisfies Stop,
        { url: handBack },
        { url: target },
        { url: target, shell: true },
      ],
    ],
  ])('waits for it and ends on next: %s', async (_case, stops: Stop[]) => {
    inATestOf(TEST_TIME);
    const { page, clock, listening } = pageDoing([{ stops }]);

    await login(page, HUB, '/demo/items', OWNER);

    expect(page.url()).toBe(target);
    expect(clock()).toBeGreaterThanOrEqual(LATE);
    expect(listening(), 'listeners left on the page').toBe(0);
  });
});

describe('login, when the SaaS says one of its steps is not coming', () => {
  const PASSWORD_MISMATCH = 'The email address and/or password you specified are not correct.';
  it.each([
    [
      'it turns the sign-in down',
      signingIn({}, { 'sign-in': { to: 'sign-in', status: 400, errors: [PASSWORD_MISMATCH] } }, 'code form'),
      `the SaaS turned the sign-in down, it answered 400: «${PASSWORD_MISMATCH}»`,
    ],
    ['it fails on the sign-in', signingIn({}, { 'sign-in': { to: 'sign-in', status: 500 } }, 'code form'), 'the SaaS failed on the sign-in, it answered 500'],
    ['it asks for the code without having mailed it', signingIn({}, { 'sign-in': { to: 'sign-in', status: 401 } }, 'code answer'), 'mail not found'],
    ['it fails on the code', signingIn({}, { code: { to: 'code', status: 500 } }, 'way back'), 'the SaaS failed on the code, it answered 500'],
    ['its page answers an error (a 500 on its /launch)', [{ url: launch, status: 500 }], `the SaaS answered 500 to ${launch}`],
    [
      'its page answers an error once it has taken the code (a 500 on its /hub-login/ on the way back)',
      [...signingIn({}, {}, 'way back'), { url: handBack, status: 500 }],
      `the SaaS answered 500 to ${handBack}`,
    ],
    [
      'it refuses the jump on its error page (the account is not a member of this hub)',
      [{ url: handBack, for: 1_000 }, { url: refusedJump('not_a_member') }],
      `the SaaS stopped the login on its error page ${refusedJump('not_a_member')}`,
    ],
    [
      'it refuses the jump on its error page once it has taken the code (too many jumps of the account)',
      [...signingIn({}, {}, 'way back'), { url: refusedJump('too_many') }],
      `the SaaS stopped the login on its error page ${refusedJump('too_many')}`,
    ],
    [
      'the page leaves the SaaS for an address that is neither it nor the hub (Chrome’s error page)',
      [{ url: launch, for: 1_000 }, { url: 'chrome-error://chromewebdata/' }],
      'went to chrome-error://chromewebdata/',
    ],
    [
      'the page leaves the SaaS for Chrome’s error page while it has the code',
      [...signingIn({}, {}, 'code answer'), { url: 'chrome-error://chromewebdata/' }],
      'went to chrome-error://chromewebdata/',
    ],
  ])('fails at once, saying so: %s', async (_case, stops: Stop[], why) => {
    inATestOf(TEST_TIME);
    const { page, clock, listening } = pageDoing([{ stops }]);

    const failure = await outcomeOf(page);

    expect(failure).toMatch(new RegExp(`^Error: login on ${HUB}: `));
    expect(failure).toContain(why);
    expect(failure).not.toContain('code rejected');
    expect(clock(), 'failed within a few seconds of the page').toBeLessThan(5_000);
    expect(listening(), 'listeners left on the page').toBe(0);
  });

  it('a code it turns down: «code rejected», with its answer and what it said, at once', async () => {
    inATestOf(TEST_TIME);
    const turnedDown: Stop = {
      url: verifyEmail,
      form: 'code',
      alert: 'Incorrect code.',
      answers: { to: 'code', status: 400, errors: ['Incorrect code.'] },
    };
    const { page, clock, listening } = pageDoing([{ stops: [...signingIn({}, {}, 'code answer'), turnedDown] }]);

    const failure = await outcomeOf(page);

    expect(failure).toBe(
      `Error: login on ${HUB}: code rejected, the SaaS answered 400 (code ${MAILED} for ${OWNER.email}, at ${verifyEmail}): «Incorrect code.»`,
    );
    expect(clock(), 'failed within a few seconds of the page').toBeLessThan(5_000);
    expect(listening(), 'listeners left on the page').toBe(0);
  });

  it.each([
    [
      'a code its request gets no answer to (the connection reset): it did not answer the code, not «code rejected»',
      // The SaaS's page says it could not sign in: an alert the SaaS did not answer, only its page wrote.
      [
        ...signingIn({}, {}, 'code answer'),
        {
          url: verifyEmail,
          form: 'code',
          alert: 'We could not sign you in. Please try again.',
          answers: { to: 'code', failure: 'net::ERR_CONNECTION_RESET' },
        } satisfies Stop,
      ],
      `^Error: login on ${HUB}: the SaaS did not answer the code \\(net::ERR_CONNECTION_RESET\\) \\(code ${MAILED} for ${OWNER.email}, at `,
    ],
    [
      'a sign-in its request gets no answer to (the connection refused): it did not answer the sign-in',
      [
        ...signingIn({}, {}, 'sign-in answer'),
        { url: launch, form: 'sign-in', answers: { to: 'sign-in', failure: 'net::ERR_CONNECTION_REFUSED' } } satisfies Stop,
      ],
      `^Error: login on ${HUB}: the SaaS did not answer the sign-in \\(net::ERR_CONNECTION_REFUSED\\)$`,
    ],
  ])('%s; one more try, which ends the same', async (_case, stops: Stop[], unanswered) => {
    inATestOf(TEST_TIME);
    const { page, went, clock, listening } = pageDoing([{ stops }, { stops }]);
    // When the first try fails, on the page's clock. Its wait for the answer stays on, as Playwright's does: on this
    // page's clock it runs out before the second try starts, so the clock at the end says nothing of the first try.
    const firstTryFailed: number[] = [];
    vi.spyOn(console, 'warn').mockImplementation(() => void firstTryFailed.push(clock()));

    const failure = await outcomeOf(page);

    expect(failure).toMatch(new RegExp(unanswered));
    expect(failure).not.toContain('code rejected');
    expect(went, 'one more try, from next again').toEqual([target, target]);
    expect(firstTryFailed).toHaveLength(1);
    expect(firstTryFailed[0], 'the first try failed within a few seconds of the page').toBeLessThan(5_000);
    expect(listening(), 'listeners left on the page').toBe(0);
  });

  it('a script of the SaaS answered with an error (its dev server optimizing it again, which reloads the page) is no sign: it signs in', async () => {
    inATestOf(TEST_TIME);
    const { page, went, listening } = pageDoing([{ stops: [{ url: launch, script: { status: 504 }, for: 1_000 }, ...signingIn()] }]);

    await login(page, HUB, '/demo/items', OWNER);

    expect(page.url()).toBe(target);
    expect(went).toEqual([target]);
    expect(listening(), 'listeners left on the page').toBe(0);
  });

  it('a script of the SaaS that fails on the network (its dev server restarting) is a refused connection: one more try, which signs in', async () => {
    await endsOnNextAtTheSecondTry([{ stops: [{ url: launch, script: { failure: 'net::ERR_CONNECTION_REFUSED' } }] }, { stops: signingIn() }]);
  });
});

describe('login, when the SaaS never answers the code', () => {
  it('fails saying the SaaS did not answer it, not «code rejected», once the test’s time is over', async () => {
    inATestOf(TEST_TIME);
    const { page, clock, listening } = pageDoing([{ stops: signingIn({}, {}, 'code answer') }]);

    const failure = await outcomeOf(page);

    expect(failure).toMatch(
      new RegExp(`^Error: login on ${HUB}: the SaaS did not answer the code within ${TEST_TIME} ms \\(code ${MAILED} for ${OWNER.email}, at `),
    );
    expect(failure).not.toContain('code rejected');
    expect(clock()).toBeGreaterThanOrEqual(TEST_TIME);
    expect(listening(), 'listeners left on the page').toBe(0);
  });
});
