// «Sending to the accountant» of Expenses → Settings (EXPENSE-F18): its switch, the people of the business it goes to
// (never an email typed freely from ERPlora's address) or, «Send from» an address of the business's own (EMAIL_INBOX-F20),
// the emails written, and its frequency, painted from the page's form and changed through it, and below them the next
// and the last sending.
import { describe, expect, it } from 'vitest';
import { shallowRef } from 'vue';

import { ionChecked, ionValue, mountExpense, words } from '../__tests__/mount-expense';
import type { SettingsForm, SettingsState } from '../lib/expenseSettings';
import type { SettingsOut } from '../../../../frontend/generated/operation-types/expense';
import SettingsSending from './SettingsSending.vue';

const FORM: SettingsForm = {
  send_enabled: false,
  send_to: [],
  send_from: '',
  send_every: 'quarter',
  remind_enabled: false,
  remind_days: '3',
};
const PEOPLE = [
  { name: 'Marta', email: 'marta@bar.example' },
  { name: 'Asesores', email: 'ana@gestoria.es' },
];
const CITAS = 'citas@bar.example';
const DATA = { next_send: null, last_send: null, recipients: PEOPLE, senders: [] } as unknown as SettingsOut;

function state(errors: Record<string, string> = {}, form: Partial<SettingsForm> = {}): SettingsState & { changes: [string, unknown][] } {
  const changes: [string, unknown][] = [];
  return {
    changes,
    form: shallowRef({ ...FORM, ...form }),
    fieldErrors: shallowRef(errors),
    set: (field, value) => changes.push([field, value]),
  };
}

async function open(settings: SettingsState, data: SettingsOut = DATA) {
  const m = await mountExpense(SettingsSending, { props: { settings, data } });
  return { ...m, field: (name: string) => m.inDoc(`expense-settings-${name}`) as HTMLElement & { errorText?: string } };
}

describe('SettingsSending', () => {
  it('hands each change to the form', async () => {
    const settings = state();
    const s = await open(settings);
    await ionChecked(s.field('send_enabled'), true);
    await ionValue(s.field('send-to'), ['ana@gestoria.es']);
    await ionValue(s.field('send_every'), 'month');
    expect(settings.changes).toEqual([
      ['send_enabled', true],
      ['send_to', ['ana@gestoria.es']],
      ['send_every', 'month'],
    ]);
  });

  it('offers the people of the business, several at once, and nothing typed', async () => {
    const s = await open(state());
    const field = s.field('send-to') as HTMLElement & { multiple?: boolean; label?: string; helperText?: string };
    expect([field.tagName, field.multiple, field.label]).toEqual(['ION-SELECT', true, 'Send to']);
    expect(field.helperText).toBe('People of the business. Invite your accountancy firm to the business to choose it.');
    expect(s.field('send-from')).toBeNull();
    const offered = [...field.querySelectorAll('ion-select-option')].map((option) => option.textContent?.trim());
    expect(offered).toEqual(['Marta · marta@bar.example', 'Asesores · ana@gestoria.es']);
  });

  it('says when an email was not sent because it is no longer anyone’s of the business', async () => {
    const last = {
      period_from: '2026-10-01',
      period_to: '2026-12-31',
      emails: [{ to_address: 'luis@gestoria.es', status: 'failed', failure: 'not_a_member' }],
    };
    const s = await open(state(), { ...DATA, last_send: last } as SettingsOut);
    expect(words(s.field('failed'))).toBe('Did not go to luis@gestoria.es: it is no longer anyone’s email of the business');
  });

  it('says a refused email under the emails, whichever of them it was', async () => {
    const s = await open(state({ 'send_to.2': 'Enter a valid email address.' }));
    expect(s.field('send-to').errorText).toBe('Enter a valid email address.');
  });

  it('says the emails still going out', async () => {
    const last = {
      period_from: '2026-10-01',
      period_to: '2026-12-31',
      emails: [{ to_address: 'ana@gestoria.es', status: 'queued', failure: '' }],
    };
    const s = await open(state(), { ...DATA, last_send: last } as SettingsOut);
    expect(words(s.field('going'))).toBe('Going out to 1 email…');
  });
});

describe('SettingsSending from an address of the business’s own', () => {
  const withCitas = { ...DATA, senders: [CITAS] } as SettingsOut;
  type Field = HTMLElement & { label?: string; value?: unknown; helperText?: string };

  it('offers it, and hands the address chosen to the form', async () => {
    const settings = state();
    const s = await open(settings, withCitas);
    expect((s.field('send-from') as Field).label).toBe('Send from');
    await ionValue(s.field('send-from'), CITAS);
    expect(settings.changes).toEqual([['send_from', CITAS]]);
  });

  it('from it the listing goes to the emails written, separated by commas, and says where the replies arrive', async () => {
    const settings = state({}, { send_from: CITAS, send_to: ['ana@gestoria.es'] });
    const s = await open(settings, withCitas);
    const field = s.field('send-to') as Field;
    expect([field.tagName, field.label, field.value]).toEqual(['ION-TEXTAREA', 'Accountancy firm’s emails', 'ana@gestoria.es']);
    expect(field.helperText).toBe(`Separate them with commas. Replies reach ${CITAS}.`);
    await ionValue(field, 'facturas@gestoria.example, ana@gestoria.es', 'ionInput');
    expect(settings.changes).toEqual([['send_to', ['facturas@gestoria.example', 'ana@gestoria.es']]]);
  });

  it('back to ERPlora’s address, only the people of the business stay among whom it goes to', async () => {
    const settings = state({}, { send_from: CITAS, send_to: ['facturas@gestoria.example', 'ANA@gestoria.es'] });
    const s = await open(settings, withCitas);
    await ionValue(s.field('send-from'), '');
    expect(settings.changes).toEqual([
      ['send_from', ''],
      ['send_to', ['ANA@gestoria.es']],
    ]);
  });

  it.each([
    ['password_rejected', 'the address it leaves from no longer accepts its password'],
    ['signed_out', 'the address it leaves from lost its permission at Microsoft'],
  ])('says why an email did not leave from it (%s)', async (failure, reason) => {
    const last = { period_from: '2026-10-01', period_to: '2026-12-31', emails: [{ to_address: 'ana@gestoria.es', status: 'failed', failure }] };
    const s = await open(state(), { ...withCitas, last_send: last } as SettingsOut);
    expect(words(s.field('failed'))).toBe(`Did not go to ana@gestoria.es: ${reason}`);
  });

  it('speaks Spanish', async () => {
    const settings = state({}, { send_from: CITAS, send_to: [] });
    const m = await mountExpense(SettingsSending, { props: { settings, data: withCitas }, locale: 'es' });
    const field = m.inDoc('expense-settings-send-to') as Field;
    expect([(m.inDoc('expense-settings-send-from') as Field).label, field.label]).toEqual(['Enviar desde', 'Correos de la gestoría']);
    expect(field.helperText).toBe(`Sepáralos con comas. Las respuestas llegan a ${CITAS}.`);
  });
});
