// Expenses → Settings (EXPENSE-F18, EXPENSE-F19): «Sending to the accountant» and «Payment reminders», live (the
// factory values until the business saves); «Save» sends only what was touched and changed, the emails as a list,
// and a refusal goes under its field. The next and the last sending and the reminder's count now are said below.
import { describe, expect, it } from 'vitest';

import { pressEnter } from '../../../../base/frontend/__tests__/settings-form';
import {
  click,
  errorFrame,
  flush,
  ionChecked,
  ionValue,
  itPaintsTheTabsItsSessionOpens,
  type MountOptions,
  mountExpense,
  OWNER,
  SETTINGS_MANAGER,
  words,
} from '../__tests__/mount-expense';
import type { ExpenseSettings } from '../operations/settings';
import SettingsPage from './SettingsPage.vue';

const OP = 'expense.settings.get';
const SETTINGS: ExpenseSettings = {
  send_enabled: true,
  send_to: ['ana@gestoria.es', 'luis@gestoria.es'],
  send_every: 'quarter',
  remind_enabled: true,
  remind_days: 3,
  updated_at: '2026-11-14T11:00:00Z',
  next_send: { on: '2027-01-01', period_from: '2026-10-01', period_to: '2026-12-31' },
  last_send: {
    period_from: '2026-07-01',
    period_to: '2026-09-30',
    emails: [
      { to_address: 'ana@gestoria.es', status: 'sent', failure: '' },
      { to_address: 'luis@gestoria.es', status: 'failed', failure: 'refused' },
    ],
  },
  due: { count: 3, overdue: 1, earliest: '2026-11-10' },
};

type Control = HTMLElement & { label?: string; value?: unknown; checked?: boolean; errorText?: string; disabled?: boolean };

async function setup(options: MountOptions = {}) {
  const m = await mountExpense(SettingsPage, { path: '/expense/settings', session: SETTINGS_MANAGER, ...options });
  await m.live();
  const field = (name: string) => m.inDoc(`expense-settings-${name}`) as Control;
  return { ...m, field, show: (data: unknown) => m.result(OP, data) };
}

describe('SettingsPage', () => {
  itPaintsTheTabsItsSessionOpens(() => setup(), [
    ['dashboard', 'Dashboard'],
    ['expenses', 'Expenses'],
    ['suppliers', 'Suppliers'],
    ['settings', 'Settings'],
  ]);

  it('paints both sections with the business values, and Save waits for a change', async () => {
    const s = await setup();
    expect(s.field('loading')?.textContent).toContain('Loading…');
    await s.show(SETTINGS);
    expect(s.field('sending').textContent).toContain('Sending to the accountant');
    expect(s.field('reminders').textContent).toContain('Payment reminders');
    expect([s.field('send_enabled').checked, s.field('remind_enabled').checked]).toEqual([true, true]);
    expect(s.field('send_to').value).toBe('ana@gestoria.es, luis@gestoria.es');
    expect(s.field('send_every').value).toBe('quarter');
    expect(s.field('remind_days').value).toBe('3');
    expect(s.field('save').disabled).toBe(true);
  });

  it('says the next sending, the last one and the reminders due now', async () => {
    const s = await setup();
    await s.show(SETTINGS);
    expect(words(s.field('next'))).toBe('Next sending: Jan 1, 2027 (Oct – Dec 2026)');
    expect(words(s.field('last'))).toBe('Last: Jul – Sep 2026, to 1 email');
    expect(words(s.field('failed'))).toBe('Did not go to luis@gestoria.es: the address takes no mail');
    expect(words(s.field('due'))).toBe('Now: 1 overdue and 2 falling due within 3 days');
  });

  it('says nothing of a sending while there is none, nor of the reminder while it is off', async () => {
    const s = await setup();
    await s.show({ ...SETTINGS, send_enabled: false, remind_enabled: false, next_send: null, last_send: null, due: null });
    expect([s.field('next'), s.field('last'), s.field('due')]).toEqual([null, null, null]);
  });

  it('saves only what was touched and changed, the emails as a list', async () => {
    const s = await setup();
    await s.show(SETTINGS);
    s.answer(200, { ...SETTINGS, send_to: ['ana@gestoria.es'], send_every: 'month', remind_days: 5 });
    await ionValue(s.field('send_to'), 'ana@gestoria.es; ', 'ionInput');
    await ionValue(s.field('send_every'), 'month');
    await ionValue(s.field('remind_days'), '5', 'ionInput');
    await click(s.field('save'));
    expect(s.sent()).toEqual([
      {
        method: 'POST',
        path: '/api/expense/settings/update',
        query: {},
        body: { send_to: ['ana@gestoria.es'], send_every: 'month', remind_days: 5 },
      },
    ]);
    expect(s.field('saved')?.textContent).toContain('Settings saved.');
    await ionChecked(s.field('remind_enabled'), false);
    await pressEnter(s.inDoc('expense-settings'));
    expect(s.sent().at(-1)?.body).toEqual({ remind_enabled: false });
  });

  it('an email refused by the server goes under the emails field', async () => {
    const s = await setup();
    await s.show(SETTINGS);
    s.answer(422, {
      error: { code: 'invalid_payload', message: 'Invalid payload', fields: { 'send_to.1': 'Enter a valid email address.' } },
    });
    await ionValue(s.field('send_to'), 'ana@gestoria.es, luis at gestoria', 'ionInput');
    await click(s.field('save'));
    expect(s.field('send_to').errorText).toBe('Enter a valid email address.');
  });

  it('taking the wrong email out of the list takes its reason away, though the saved ones are left', async () => {
    const s = await setup();
    await s.show(SETTINGS);
    s.answer(422, {
      error: { code: 'invalid_payload', message: 'Invalid payload', fields: { 'send_to.2': 'Enter a valid email address.' } },
    });
    await ionValue(s.field('send_to'), 'ana@gestoria.es, luis@gestoria.es, bad', 'ionInput');
    await click(s.field('save'));
    expect(s.field('send_to').errorText).toBe('Enter a valid email address.');
    await ionValue(s.field('send_to'), 'ana@gestoria.es, luis@gestoria.es', 'ionInput');
    expect(s.field('send_to').errorText ?? '').toBe('');
  });

  it('says why the settings could not be loaded, with Retry', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'internal_error'));
    await flush();
    expect(words(s.field('load-error'))).toContain('The settings could not be loaded');
    expect(s.field('retry')).not.toBeNull();
    expect(s.field('send_to')).toBeNull();
  });

  it('whoever may not change the settings is told so, and sees no form', async () => {
    const s = await setup({ session: OWNER });
    expect(s.field('forbidden')).not.toBeNull();
    expect(s.field('send_to')).toBeNull();
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(SETTINGS);
    expect(s.field('sending').textContent).toContain('Envío a la gestoría');
    expect(words(s.field('next'))).toBe('Próximo envío: 1 ene 2027 (oct–dic 2026)');
    expect(words(s.field('due'))).toBe('Ahora: 1 vencido y 2 que vencen en 3 días');
  });
});
