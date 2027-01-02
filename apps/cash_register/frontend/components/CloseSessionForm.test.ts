// The body of «Close session · S-…» (CASH_REGISTER-F07, F08, F09): the shift review (Sales' open checks,
// the kitchen tickets not served yet and the prints that did not come out, as the close's summary counts them; a
// reading refused makes the review incomplete), «Expected in the
// drawer» and «Difference» while typing (only when the server shows the expected to this person), «Counted
// cash» (from the session's last closing count, never an opening one), «Closing notes», «Close session».
// Empty counted cash is asked for; with open checks the first press warns and the second closes («Close
// anyway»). Success says «Session S-… closed · expected … · counted … · difference …». What another app records
// (Tips, CASH_REGISTER-F18) shows in its own lines before the expected, as the detail names them.
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import { business, click, errorFrame, flush, ionValue, JAPANESE, mountCash, words } from '../__tests__/mount-cash-register';
import { itReadsAmountsAsTheHub, itReadsWhatWasLeftOnceTheMoneyArrives } from '../__tests__/money-field';
import { expectWindowSaysMoneyUnreadable } from '../../../../base/frontend/__tests__/save-waits-for-money';
import { plain } from '../lib/money';
import type { BusinessOut } from '../../../../frontend/generated/operation-types/base';
import type { AppLine, ShiftReviewOut } from '../../../../frontend/generated/operation-types/cash_register';
import { TIPS } from './__tests__/session';
import CloseSessionForm from './CloseSessionForm.vue';

const prop = (el: Element | null, name: string): unknown => (el as unknown as Record<string, unknown>)[name];
const SESSION = { id: 's1', number: 'S-261014-0001' };
const DETAIL = 'cash_register.session.get';
const COUNTS = 'cash_register.count.list';
const SUMMARY = 'cash_register.session.closing_summary';

const detail = (expected: number | null) => ({ id: 's1', number: 'S-261014-0001', status: 'open', summary: { expected_cash: expected } });
const withTips = (expected: number | null, lines: AppLine[] | null = TIPS) => {
  const answer = detail(expected);
  return { ...answer, summary: { ...answer.summary, app_lines: lines } };
};
const counts = (rows: unknown[]) => ({ rows, total: rows.length, limit: 20, offset: 0 });
/** The close's summary, with what is still pending in it. */
const summary = (pending: Partial<ShiftReviewOut> = {}) => ({
  session_id: 's1',
  pending: {
    open_checks: 0, open_check_labels: [], unserved: 0, unserved_labels: [], prints: 0, print_usages: [], incomplete: false, ...pending,
  },
});

/** What the hub answers once the session is closed with its expected cash counted. */
const CLOSED = { id: 's1', number: 'S-261014-0001', status: 'closed', expected_balance: 10150, closing_balance: 10150, difference: 0 };

async function setup(locale: 'en' | 'es' = 'en', options: { business?: BusinessOut | null } = {}) {
  const m = await mountCash(CloseSessionForm, { props: { session: SESSION }, locale, ...options });
  await m.live();
  const counted = () => m.inDoc('cash-register-close-counted');
  const submit = () => click(m.inDoc('cash-register-close-submit'));
  const ready = async (expected: number | null = 10150, countRows: unknown[] = [], pending: Partial<ShiftReviewOut> = {}) => {
    await m.result(DETAIL, detail(expected));
    await m.result(COUNTS, counts(countRows));
    await m.result(SUMMARY, summary(pending));
  };
  /** Counts the expected cash and presses «Close» once. */
  const closeCountingTheExpected = async () => {
    await ionValue(counted(), '101,50', 'ionInput');
    m.answer(200, CLOSED);
    await submit();
  };
  return { ...m, counted, submit, ready, closeCountingTheExpected };
}

/** Counts the expected cash and presses «Close» twice: the first press only warns, its button now «Close anyway»; the
 *  second closes. */
async function expectClosesOnTheSecondPress(s: Awaited<ReturnType<typeof setup>>): Promise<void> {
  await ionValue(s.counted(), '101,50', 'ionInput');
  await s.submit();
  expect(s.sent()).toEqual([]);
  expect(s.find('cash-register-review-confirm').exists()).toBe(true);
  expect(s.inDoc('cash-register-close-submit')?.textContent?.trim()).toBe('Close anyway');
  s.answer(200, CLOSED);
  await s.submit();
  expect(s.sent()).toHaveLength(1);
}

describe('CloseSessionForm', () => {
  it('reads the session, its counts and what is still pending, counted by the server', async () => {
    const s = await setup();
    expect(s.params(DETAIL)).toEqual([{ session_id: 's1' }]);
    expect(s.params(COUNTS)).toEqual([{ session_id: 's1', limit: 20 }]);
    expect(s.params(SUMMARY)).toEqual([{ session_id: 's1', closing_balance: 0 }]);
    expect(s.find('cash-register-review-checking').exists()).toBe(true);
  });

  it('never follows a whole list of another app to count it: a busy kitchen does not fit in a live answer (hub#4140)', async () => {
    const s = await setup();
    for (const list of ['kitchen.ticket.board', 'sale.order.list', 'printing.job.summary'] as const) expect(s.params(list), list).toEqual([]);
  });

  it('starts from the last closing count, never an opening one, and shows expected and difference live', async () => {
    const s = await setup();
    await s.ready(10150, [
      { id: 'c2', type: 'opening', total: 99999 },
      { id: 'c1', type: 'closing', total: 10100 },
    ]);
    expect(prop(s.counted(), 'value')).toBe('101.00');
    const figures = () => plain(s.find('cash-register-close-expected').text());
    expect(figures()).toContain('Expected in the drawer');
    expect(figures()).toContain('€101.50');
    expect(figures()).toContain('-€0.50');
    await ionValue(s.counted(), '102', 'ionInput');
    expect(figures()).toContain('+€0.50');
  });

  it('a blind count shows neither the expected nor the difference', async () => {
    const s = await setup();
    await s.ready(null);
    expect(s.find('cash-register-close-expected').exists()).toBe(false);
  });

  it("shows another app's lines before the expected cash they add up to, in the reader's language", async () => {
    for (const [locale, said] of [
      ['en', ['Tips in cash €5.00', 'Tips by card €7.00', 'Tips paid out -€2.00']],
      ['es', ['Tips in cash 5,00 €', 'Tips by card 7,00 €', 'Tips paid out -2,00 €']],
    ] as const) {
      const s = await setup(locale);
      await s.result(DETAIL, withTips(10300));
      const lines = s.find('cash-register-close-app-lines');
      expect(lines.findAll('[data-testid^="cash-register-close-app-lines-"]').map((line) => words(line.element))).toEqual(said);
      const expected = s.find('cash-register-close-expected').element;
      expect(lines.element.compareDocumentPosition(expected) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it('shows no line of an app when there is none, nor when a blind count hides them', async () => {
    for (const answer of [detail(10150), withTips(10150, []), withTips(null, null)]) {
      const s = await setup();
      await s.result(DETAIL, answer);
      expect(s.find('cash-register-close-app-lines').exists()).toBe(false);
    }
  });

  it('asks for the counted cash and sends nothing without it', async () => {
    const s = await setup();
    await s.ready();
    await s.submit();
    expect(prop(s.counted(), 'errorText')).toBe('Type the counted cash to close the session.');
    expect(s.sent()).toEqual([]);
  });

  it('closes with the counted cash in cents and the notes, and says the three figures', async () => {
    const s = await setup();
    await s.ready();
    await ionValue(s.counted(), '101', 'ionInput');
    await ionValue(s.inDoc('cash-register-close-notes'), ' short ', 'ionInput');
    s.answer(200, { id: 's1', number: 'S-261014-0001', status: 'closed', expected_balance: 10150, closing_balance: 10100, difference: -50 });
    await s.submit();
    expect(s.sent()).toEqual([
      {
        method: 'POST',
        path: '/api/cash_register/sessions/close',
        query: {},
        body: { session_id: 's1', closing_balance: 10100, closing_notes: 'short' },
      },
    ]);
    expect(plain(vi.mocked(toastSuccess).mock.calls[0][0])).toBe('Session S-261014-0001 closed · expected €101.50 · counted €101.00 · difference -€0.50');
    expect(s.wrapper.emitted('closed')).toHaveLength(1);
  });

  it('the server’s reason under the counted cash goes as soon as it is typed again, and so does the notice above it', async () => {
    const s = await setup();
    await s.ready();
    await ionValue(s.counted(), '101', 'ionInput');
    const reason = 'Enter an amount of 0 or more.';
    s.answer(422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { closing_balance: reason } } });
    await s.submit();
    expect([prop(s.counted(), 'errorText'), !!s.inDoc('cash-register-close-error')]).toEqual([reason, true]);

    s.counted()!.dispatchEvent(new Event('input', { bubbles: true }));
    await ionValue(s.counted(), '102', 'ionInput');
    expect([prop(s.counted(), 'errorText') || '', !!s.inDoc('cash-register-close-error')]).toEqual(['', false]);
  });

  it('with open checks the first press warns and the second closes anyway', async () => {
    const s = await setup();
    await s.ready(10150, [], { open_checks: 1, open_check_labels: ['Table 4'] });
    expect(s.find('cash-register-review').text()).toContain('Table 4');
    await expectClosesOnTheSecondPress(s);
  });

  it('warns of the kitchen tickets not served, however many, and the prints that did not come out', async () => {
    const s = await setup();
    await s.ready(10150, [], { unserved: 241, unserved_labels: ['Table 4', '#13'], prints: 2, print_usages: ['receipt', 'kitchen'] });
    const review = s.find('cash-register-review').text();
    expect(review).toContain('Kitchen tickets not served: 241');
    expect(review).toContain('Table 4 · #13');
    expect(review).toContain('Prints not out yet: 2');
    expect(review).toContain('Receipts · Kitchen');
    expect(review).not.toContain('Open checks');
    expect(review).not.toContain('could not be checked');
    await expectClosesOnTheSecondPress(s);
  });

  it.each([
    ['kitchen tickets not served', { unserved: 241 }],
    ['prints that did not come out', { prints: 1, print_usages: ['receipt'] }],
  ])('%s alone ask for the second press', async (_what, pending) => {
    const s = await setup();
    await s.ready(10150, [], pending);
    await expectClosesOnTheSecondPress(s);
  });

  it('with nothing pending it says nothing and closes at once', async () => {
    const s = await setup();
    await s.ready();
    for (const part of ['-checking', '', '-unavailable']) expect(s.find(`cash-register-review${part}`).exists()).toBe(false);
    await s.closeCountingTheExpected();
    expect(s.sent()).toHaveLength(1);
  });

  it('a reading the server was refused makes the review incomplete, with what the others found', async () => {
    const s = await setup();
    await s.ready(10150, [], { incomplete: true });
    expect(s.find('cash-register-review-unavailable').exists()).toBe(true);
    await s.result(SUMMARY, summary({ incomplete: true, open_checks: 1 }), {}, 2);
    expect(s.find('cash-register-review').text()).toContain('could not be checked');
  });

  it('a review that could not be read is said and does not ask for a second press', async () => {
    const s = await setup();
    await s.result(DETAIL, detail(10150));
    s.net.lastStream().push(errorFrame(s.subId(SUMMARY), 'internal_error'));
    await flush();
    expect(s.find('cash-register-review-checking').exists()).toBe(false);
    expect(s.find('cash-register-review-unavailable').exists()).toBe(true);
    await s.closeCountingTheExpected();
    expect(s.sent()).toHaveLength(1);
  });

  it('the session just closed is no failed review: its last answer stays while the window goes', async () => {
    const s = await setup();
    await s.ready(10150, [], { open_checks: 1 });
    s.net.lastStream().push(errorFrame(s.subId(SUMMARY), 'cash_register.session_not_open'));
    await flush();
    expect(s.find('cash-register-review').text()).toContain('Open checks: 1');
    expect(s.find('cash-register-review').text()).not.toContain('could not be checked');
  });

  it('the server’s refusal is read above the buttons', async () => {
    const s = await setup();
    await s.ready();
    await ionValue(s.counted(), '1', 'ionInput');
    s.answer(409, { error: { code: 'cash_register.session_not_open', message: 'That cash session is closed: a closed session takes no new movements.' } });
    await s.submit();
    expect(s.find('cash-register-close-error').text()).toContain('That cash session is closed');
    expect(s.wrapper.emitted('closed')).toBeUndefined();
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    await s.ready();
    expect(prop(s.counted(), 'label')).toBe('Efectivo contado');
    expect(s.inDoc('cash-register-close-submit')?.textContent?.trim()).toBe('Cerrar sesión');
    expect(plain(s.find('cash-register-close-expected').text())).toContain('101,50 €');
  });
});

describe('CloseSessionForm: before the business answers its money (hub#921)', () => {
  it('the last closing count is written in the business’s money, not before it answers: «1500» yen, never «15.00»', async () => {
    const s = await setup('en', { business: null });
    await s.ready(1500, [{ id: 'c1', type: 'closing', total: 1500 }]);
    expect(prop(s.counted(), 'value')).toBe('');
    await s.result('base.business.get', business(JAPANESE));
    expect(prop(s.counted(), 'value')).toBe('1500');
    s.answer(200, { id: 's1', number: 'S-261014-0001', status: 'closed', expected_balance: 1500, closing_balance: 1500, difference: 0 });
    await s.submit();
    expect(s.sent().map((call) => call.body)).toEqual([{ session_id: 's1', closing_balance: 1500, closing_notes: '' }]);
  });

  it('what the person typed before the business answered stays as typed', async () => {
    const s = await setup('en', { business: null });
    await s.ready(1500, []);
    await ionValue(s.counted(), '1400', 'ionInput');
    await s.result(COUNTS, counts([{ id: 'c1', type: 'closing', total: 1500 }]), {}, 2);
    await s.result('base.business.get', business(JAPANESE));
    expect(prop(s.counted(), 'value')).toBe('1400');
  });

  it('the difference says nothing while the count cannot be read in the business’s money: «—», then «-¥100», never 138500', async () => {
    const s = await setup('en', { business: null });
    await s.ready(1500, []);
    await ionValue(s.counted(), '1400', 'ionInput');
    const difference = () => plain(s.find('cash-register-close-expected').findAll('dd')[1].text());
    expect(difference()).toBe('—');
    await s.result('base.business.get', business(JAPANESE));
    expect(difference()).toBe('-¥100');
  });
});

describe('CloseSessionForm: a business whose money cannot be read (hub#938)', () => {
  it('says so with «Retry» instead of waiting in grey without a word; once the yen arrives «Close session» lights up', async () => {
    const s = await setup('en', { business: null });
    await s.ready(1500, []);
    await ionValue(s.counted(), '1500', 'ionInput');
    await expectWindowSaysMoneyUnreadable(s, 'cash-register-close-submit', s.sent);
  });
});

describe('CloseSessionForm: the counted cash, read as every amount of the Hub', () => {
  const window = {
    open: async (business?: BusinessOut | null) => {
      const s = await setup('en', { business });
      await s.ready();
      return s;
    },
    field: 'cash-register-close-counted',
    submit: 'cash-register-close-submit',
    amount: (body: Record<string, unknown>) => body.closing_balance,
  };
  itReadsAmountsAsTheHub(window);
  itReadsWhatWasLeftOnceTheMoneyArrives(window);
});
