// «Payment reminders» of Expenses → Settings (EXPENSE-F19): its switch and its days, painted from the page's form and
// changed through it, and below them how many expenses the reminder counts now.
import { describe, expect, it } from 'vitest';
import { shallowRef } from 'vue';

import { ionChecked, ionValue, mountExpense, words } from '../__tests__/mount-expense';
import type { SettingsForm, SettingsState } from '../lib/expenseSettings';
import type { SettingsOut } from '../../../../frontend/generated/operation-types/expense';
import SettingsReminders from './SettingsReminders.vue';

const FORM: SettingsForm = { send_enabled: false, send_to: [], send_from: '', send_every: 'quarter', remind_enabled: true, remind_days: '0' };

function state(): SettingsState & { changes: [string, unknown][] } {
  const changes: [string, unknown][] = [];
  return { changes, form: shallowRef(FORM), fieldErrors: shallowRef({}), set: (field, value) => changes.push([field, value]) };
}

async function open(settings: SettingsState, data: Partial<SettingsOut>, locale: 'en' | 'es' = 'en') {
  const m = await mountExpense(SettingsReminders, { props: { settings, data }, locale });
  return { ...m, field: (name: string) => m.inDoc(`expense-settings-${name}`) as HTMLElement };
}

describe('SettingsReminders', () => {
  it('hands each change to the form', async () => {
    const settings = state();
    const s = await open(settings, { remind_days: 0, due: null });
    await ionChecked(s.field('remind_enabled'), false);
    await ionValue(s.field('remind_days'), '7', 'ionInput');
    expect(settings.changes).toEqual([
      ['remind_enabled', false],
      ['remind_days', '7'],
    ]);
  });

  it('with no days, counts what falls due today', async () => {
    const due = { count: 2, overdue: 0, earliest: '2026-11-14' };
    expect(words((await open(state(), { remind_days: 0, due })).field('due'))).toBe('Now: none overdue and 2 falling due today');
    expect(words((await open(state(), { remind_days: 0, due }, 'es')).field('due'))).toBe('Ahora: ninguno vencido y 2 que vencen hoy');
  });
});
