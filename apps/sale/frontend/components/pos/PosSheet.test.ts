// The till's sheets (open price, note, discount, void, park, who serves…; spec «Sheets»): an
// `ion-modal` with the title and ✕, the big figure on top, the middle that scrolls and the foot with
// the confirm button always in view. A tap outside or Escape closes it.
import { describe, expect, it, vi } from 'vitest';
import { h, ref } from 'vue';

import { ionModalStubOf } from '../../../../../packages/ui/src/components/FormModal/__tests__/ionModalStub';
import { click, mountSale, settle } from '../../__tests__/mount-sale';
import PosSheet from './PosSheet.vue';
import source from './PosSheet.vue?raw';

/** What the sheet's own styles ask of it to be wide. */
const WIDE = /(ion-modal\.pos-sheet\S+)\s*\{[^}]*34rem/.exec(source)![1].replace('ion-modal', '');

async function setup(initial = true, canDismiss?: () => Promise<boolean>) {
  const open = ref(initial);
  const wide = ref(false);
  const m = await mountSale({
    setup: () => () =>
      h(
        PosSheet,
        { open: open.value, 'onUpdate:open': (v: boolean) => (open.value = v), title: 'Open price', testid: 'pos-open-price', wide: wide.value, canDismiss },
        {
          top: () => h('div', { 'data-testid': 'slot-top' }, '€12.00'),
          default: () => h('div', { 'data-testid': 'slot-body' }, 'keys'),
          foot: ({ close }: { close: () => Promise<void> }) => h('button', { 'data-testid': 'slot-foot', onClick: close }, 'Cancel'),
        },
      ),
  });
  await settle();
  return { ...m, open, wide };
}

describe('PosSheet', () => {
  it('shows its title, the top, the middle and the foot while open', async () => {
    const m = await setup();
    expect(m.find('pos-open-price-title').text()).toBe('Open price');
    for (const id of ['slot-top', 'slot-body', 'slot-foot']) expect(m.find(id).exists()).toBe(true);
    expect(m.find('pos-open-price').attributes('aria-label')).toBe('Open price');
  });

  it('is not there while closed', async () => {
    const m = await setup(false);
    expect(m.find('slot-body').exists()).toBe(false);
  });

  it('✕ closes it', async () => {
    const m = await setup();
    expect(m.find('pos-open-price-close').attributes('aria-label')).toBe('Close');
    await click(m.find('pos-open-price-close').element);
    expect(m.open.value).toBe(false);
  });

  it('a tap outside (Ionic’s own dismissal) closes it too', async () => {
    const m = await setup();
    ionModalStubOf(m.find('pos-open-price').element).tapBackdrop();
    await settle();
    expect(m.open.value).toBe(false);
  });

  it('with a can-dismiss, the ✕, a tap outside and the close it hands its foot ask it, and close only on yes', async () => {
    const asks = vi.fn(() => Promise.resolve(false));
    const m = await setup(true, asks);
    await click(m.find('pos-open-price-close').element);
    await ionModalStubOf(m.find('pos-open-price').element).tapBackdrop();
    await click(m.find('slot-foot').element);
    await settle();
    expect(asks).toHaveBeenCalledTimes(3);
    expect(m.open.value).toBe(true);
    asks.mockResolvedValue(true);
    await click(m.find('slot-foot').element);
    expect(m.open.value).toBe(false);
  });

  it('with a can-dismiss, closing it from the page (a pick, a write done) asks nothing', async () => {
    const asks = vi.fn(() => Promise.resolve(false));
    const m = await setup(true, asks);
    m.open.value = false;
    await settle();
    expect(asks).not.toHaveBeenCalled();
    expect(m.find('slot-body').exists()).toBe(false);
  });

  it('widens without losing the class Ionic hides a closed sheet with', async () => {
    const m = await setup();
    const sheet = m.find('pos-open-price').element;
    expect(sheet.matches(WIDE)).toBe(false);
    sheet.classList.add('overlay-hidden');
    m.wide.value = true;
    await settle();
    expect(sheet.matches(WIDE)).toBe(true);
    expect(sheet.classList.contains('overlay-hidden')).toBe(true);
  });
});
