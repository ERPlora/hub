// The main button of a till sheet: while it waits for something to be chosen it looks and is heard unavailable, says what
// is missing in its label and still takes the tap, so that the sheet can point at it; off only for what no choice helps.
import { mount } from '@vue/test-utils';
import { IonicVue } from '@ionic/vue';
import { afterEach, describe, expect, it } from 'vitest';
import { h } from 'vue';

import { expectHeard } from '../../../../../base/frontend/__tests__/native-button';
import PosSheetConfirm from './PosSheetConfirm.vue';

let mounted: ReturnType<typeof mount> | undefined;
afterEach(() => mounted?.unmount());

function setup(props: { waiting?: boolean; disabled?: boolean }) {
  mounted = mount(() => h(PosSheetConfirm, { testid: 'confirm', ...props }, () => 'Choose the section'), {
    attachTo: document.body,
    global: { plugins: [[IonicVue, { mode: 'ios' }]] },
  });
  const button = () => document.querySelector<HTMLElement & { disabled?: boolean }>('[data-testid="confirm"]');
  return { m: mounted, button };
}

describe('PosSheetConfirm', () => {
  it('waiting, it is heard unavailable and looks it, but takes the tap', async () => {
    const { m, button } = setup({ waiting: true });
    expect(button()?.textContent).toBe('Choose the section');
    expect(button()?.classList.contains('pos-sheet-confirm')).toBe(true);
    expect(button()?.classList.contains('pos-sheet-confirm--waiting')).toBe(true);
    expect(button()?.disabled).toBe(false);
    await expectHeard(button, 'aria-disabled', 'true');
    button()?.click();
    expect(m.findComponent(PosSheetConfirm).emitted('press')).toHaveLength(1);
  });

  it('not waiting, it is a plain button', async () => {
    const { button } = setup({});
    expect(button()?.classList.contains('pos-sheet-confirm--waiting')).toBe(false);
    await expectHeard(button, 'aria-disabled', null);
  });

  it('is off for what no choice helps', () => {
    const { button } = setup({ disabled: true });
    expect(button()?.disabled).toBe(true);
  });
});
