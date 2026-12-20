// «Sending to the accountant» of Expenses → Settings (EXPENSE-F18): its switch, the people of the business it goes to
// (never an email typed freely: it leaves from ERPlora's address) and its frequency, painted from the page's form and
// changed through it, and below them the next and the last sending.
import { describe, expect, it } from 'vitest';
import { shallowRef } from 'vue';

import { ionChecked, ionValue, mountExpense, words } from '../__tests__/mount-expense';
import type { SettingsForm, SettingsState } from '../lib/expenseSettings';
import type { ExpenseSettings } from '../operations/settings';
import SettingsSending from './SettingsSending.vue';

const FORM: SettingsForm = {
  send_enabled: false,
  send_to: [],
  send_every: 'quarter',
  remind_enabled: false,
  remind_days: '3',
};
const PEOPLE = [
  { name: 'Marta', email: 'marta@bar.example' },
  { name: 'Asesores', email: 'ana@gestoria.es' },
];
const DATA = { next_send: null, last_send: null, recipients: PEOPLE } as unknown as ExpenseSettings;

function state(errors: Record<string, string> = {}): SettingsState & { changes: [string, unknown][] } {
  const changes: [string, unknown][] = [];
  return {
    changes,
    form: shallowRef(FORM),
    fieldErrors: shallowRef(errors),
    set: (field, value) => changes.push([field, value]),
  };
}

async function open(settings: SettingsState, data: ExpenseSettings = DATA) {
  const m = await mountExpense(SettingsSending, { props: { settings, data } });
  return { ...m, field: (name: string) => m.inDoc(`expense-settings-${name}`) as HTMLElement & { errorText?: string } };
}

describe('SettingsSending', () => {
  it('hands each change to the form', async () => {
    const settings = state();
    const s = await open(settings);
    await ionChecked(s.field('send_enabled'), true);
    await ionValue(s.field('send_to'), ['ana@gestoria.es']);
    await ionValue(s.field('send_every'), 'month');
    expect(settings.changes).toEqual([
      ['send_enabled', true],
      ['send_to', ['ana@gestoria.es']],
      ['send_every', 'month'],
    ]);
  });

  it('offers the people of the business, several at once, and nothing typed', async () => {
    const s = await open(state());
    const field = s.field('send_to') as HTMLElement & { multiple?: boolean; label?: string; helperText?: string };
    expect([field.tagName, field.multiple, field.label]).toEqual(['ION-SELECT', true, 'Send to']);
    expect(field.helperText).toBe('People of the business. Invite your accountancy firm to the business to choose it.');
    const offered = [...field.querySelectorAll('ion-select-option')].map((option) => option.textContent?.trim());
    expect(offered).toEqual(['Marta · marta@bar.example', 'Asesores · ana@gestoria.es']);
  });

  it('says when an email was not sent because it is no longer anyone’s of the business', async () => {
    const last = {
      period_from: '2026-10-01',
      period_to: '2026-12-31',
      emails: [{ to_address: 'luis@gestoria.es', status: 'failed', failure: 'not_a_member' }],
    };
    const s = await open(state(), { ...DATA, last_send: last } as ExpenseSettings);
    expect(words(s.field('failed'))).toBe('Did not go to luis@gestoria.es: it is no longer anyone’s email of the business');
  });

  it('says a refused email under the emails, whichever of them it was', async () => {
    const s = await open(state({ 'send_to.2': 'Enter a valid email address.' }));
    expect(s.field('send_to').errorText).toBe('Enter a valid email address.');
  });

  it('says the emails still going out', async () => {
    const last = {
      period_from: '2026-10-01',
      period_to: '2026-12-31',
      emails: [{ to_address: 'ana@gestoria.es', status: 'queued', failure: '' }],
    };
    const s = await open(state(), { ...DATA, last_send: last } as ExpenseSettings);
    expect(words(s.field('going'))).toBe('Going out to 1 email…');
  });
});
