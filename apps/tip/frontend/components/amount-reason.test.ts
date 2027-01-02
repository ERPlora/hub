// The tips windows with an amount (TIP-F03, TIP-F06, TIP-F07, TIP-F14): what the window judges wrong in the amount is said
// under it, goes as soon as the person corrects the amount, as in every other window of the hub, and the same mistake
// made again is said again on the next press. Nothing is sent while the amount is wrong.
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import type { BusinessMountOptions } from '../../../../base/frontend/__tests__/mount-in-shell';
import { click, ionValue } from '../../../../base/frontend/__tests__/mount-in-shell';
import { MANAGER, mountTip } from '../__tests__/mount-tip';
import type { SettingsOut, TipOut } from '../../../../frontend/generated/operation-types/tip';
import DeclareTipsModal from './DeclareTipsModal.vue';
import PayoutModal from './PayoutModal.vue';
import TipAdjustModal from './TipAdjustModal.vue';
import TipFormModal from './TipFormModal.vue';

const SETTINGS: SettingsOut = {
  enabled: true,
  allow_custom: true,
  preselected: 0,
  methods: [{ method_id: 'm-cash', method_name: 'Cash', method_type: 'cash', suggestions: [] }],
};
const TIP = { id: 't1', sale_number: '20261125-0007', pool: false, amount: 250, member_id: 'm-bea', member_name: 'Bea Gil' } as TipOut;

interface Window {
  component: Component;
  options: BusinessMountOptions;
  testid: string;
  settings?: boolean;
  wrong: string;
  right: string;
  reason: string;
}

const WINDOWS: Record<string, Window> = {
  'Declare shift tips': {
    component: DeclareTipsModal,
    options: { props: { open: true } },
    testid: 'tip-declare',
    wrong: '-3',
    right: '5',
    reason: 'Write what you received in hand as an amount of zero or more.',
  },
  'Record tip': {
    component: TipFormModal,
    options: { props: { open: true }, session: MANAGER },
    testid: 'tip-form',
    settings: true,
    wrong: '0',
    right: '2',
    reason: 'Write the tip as an amount above zero.',
  },
  'Pay a person': {
    component: PayoutModal,
    options: { props: { open: true, person: { member_id: 'm-bea', member_name: 'Bea Gil', pending: 1250 } } },
    testid: 'tip-payout',
    wrong: '0',
    right: '5',
    reason: 'Write the payout as an amount above zero.',
  },
  'Adjust a tip': {
    component: TipAdjustModal,
    options: { props: { open: true, tip: TIP }, session: MANAGER },
    testid: 'tip-adjust',
    wrong: '0',
    right: '3',
    reason: 'Write the tip as an amount above zero.',
  },
};

async function setup(window: Window) {
  const m = await mountTip(window.component, window.options);
  await m.live();
  if (window.settings) await m.result('tip.settings.get', SETTINGS);
  const amount = () => m.inDoc(`${window.testid}-amount`) as unknown as { errorText?: string } & Element;
  /** A person types in the amount: the native `input` bubbles out of the field, then Ionic's `ionInput`. */
  async function type(text: string): Promise<void> {
    amount().dispatchEvent(new Event('input', { bubbles: true }));
    await ionValue(amount(), text, 'ionInput');
  }
  const submit = () => click(m.inDoc(`${window.testid}-submit`));
  const sent = () => m.sent().filter((call) => call.method !== 'GET');
  const onTop = () => m.inDoc(`${window.testid}-error`)?.textContent ?? null;
  return { amount, type, submit, sent, onTop };
}

describe.each(Object.entries(WINDOWS))('%s: the reason under the amount (hub#3322)', (_, window) => {
  it('goes as soon as the amount is corrected, and comes back when the same mistake is pressed again', async () => {
    const s = await setup(window);
    await s.type(window.wrong);
    await s.submit();
    expect([s.amount().errorText, s.onTop()]).toEqual([window.reason, null]);
    await s.type(window.right);
    expect(s.amount().errorText ?? '').toBe('');
    expect(s.amount().classList.contains('ion-invalid')).toBe(false);
    await s.type(window.wrong);
    await s.submit();
    expect([s.amount().errorText, s.sent()]).toEqual([window.reason, []]);
  });
});
