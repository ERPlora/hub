// The sheet a voucher's lists open over the packages table (Sold vouchers, Movements, Vouchers with no customer): its
// title, its list and «Close». The list pages itself.
import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { click, mountService, settle } from '../__tests__/mount-service';
import SheetModal from './SheetModal.vue';

/** The sheet as a list opens it: open, with its rows inside. */
const Opened = defineComponent(() => {
  const open = ref(true);
  return () =>
    h(
      SheetModal,
      { open: open.value, 'onUpdate:open': (now: boolean) => (open.value = now), title: 'Sold vouchers — Bono', testid: 'sheet' },
      { default: () => h('p', { 'data-testid': 'sheet-list' }, 'rows') },
    );
});

async function setup(locale: 'en' | 'es' = 'en') {
  const m = await mountService(Opened, { locale });
  await settle();
  return m;
}

describe('SheetModal', () => {
  it('shows its title and its list, and closes', async () => {
    const m = await setup();
    expect(m.inDoc('sheet-title')?.textContent).toContain('Sold vouchers — Bono');
    expect(m.inDoc('sheet-list')?.textContent).toBe('rows');
    await click(m.inDoc('sheet-close'));
    expect(m.wrapper.findComponent(SheetModal).props('open')).toBe(false);
  });

  it('speaks Spanish', async () => {
    const m = await setup('es');
    expect(m.inDoc('sheet-close')?.textContent).toContain('Cerrar');
  });
});
