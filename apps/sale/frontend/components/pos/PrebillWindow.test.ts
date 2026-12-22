// The pre-bill on the till (SALE-F21): it values the check while it is in the page, so the till keeps it out while
// closed and with no check, and in from its opening until Ionic has closed it.
import { describe, expect, it } from 'vitest';
import { h, ref } from 'vue';

import { expectClosedBeforeLeaving } from '../../../../../base/frontend/__tests__/window-leaves';
import { click, mountSale, settle } from '../../__tests__/mount-sale';
import { line, order } from './__tests__/fixtures';
import PrebillModal from './PrebillModal.vue';
import PrebillWindow from './PrebillWindow.vue';

const CHECK = order({ id: 'o1', label: 'Table 4', lines: [line({ id: 'l1' })] });

async function setup(check: typeof CHECK | null = CHECK) {
  const open = ref(false);
  const m = await mountSale({
    render: () => h(PrebillWindow, { open: open.value, 'onUpdate:open': (now: boolean) => (open.value = now), order: check, customerName: 'Ana' }),
  });
  return { ...m, open };
}

describe('PrebillWindow', () => {
  it('is out of the page while closed; open, it shows the check’s bill and leaves only once Ionic has closed it', async () => {
    const s = await setup();
    expect(s.wrapper.findComponent(PrebillModal).exists()).toBe(false);
    s.open.value = true;
    await settle();
    expect(s.wrapper.findComponent(PrebillModal).props()).toMatchObject({ open: true, order: CHECK, customerName: 'Ana' });
    await expectClosedBeforeLeaving(s.wrapper, PrebillModal, () => click(s.wrapper.get('[data-testid="pos-prebill-close"]').element));
    expect(s.open.value).toBe(false);
  });

  it('with no check there is no bill to show', async () => {
    const s = await setup(null);
    s.open.value = true;
    await settle();
    expect(s.wrapper.findComponent(PrebillModal).exists()).toBe(false);
  });
});
