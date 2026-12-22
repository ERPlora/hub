// «Void «<item>»» (SALE-F20): a line already sent to the kitchen leaves the check with a reason — one
// tap («Ordered by mistake», «Customer changed their mind», «Sold out», «Entered twice») or typed —
// and «Void item» cannot be pressed without one. Only whoever voids with a manager's approval reads that a manager will
// have to approve it. A refusal is read in the sheet.
import type { SessionMe } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';
import { h, ref } from 'vue';

import { click, EMPLOYEE, MANAGER, mountSale, settle } from '../../__tests__/mount-sale';
import { itAsksBeforeClosingWithSomethingIn, itTakesItsRefusalAwayOnAChange, typeIn, type SheetCase } from './__tests__/unsaved-sheet';
import VoidLineSheet from './VoidLineSheet.vue';

async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en', session: SessionMe = MANAGER) {
  const open = ref(true);
  const m = await mountSale(
    {
      setup: () => () =>
        h(VoidLineSheet, { open: open.value, 'onUpdate:open': (v: boolean) => (open.value = v), name: 'Soup', pending: false, error: null, ...props }),
    },
    { locale, session },
  );
  await settle();
  const confirm = () => m.find('pos-void-confirm');
  const disabled = () => (confirm().element as HTMLElement & { disabled?: boolean }).disabled === true;
  const box = () => m.find('pos-void-reason').element as HTMLTextAreaElement;
  const approval = () => m.inDoc('pos-void-approval')?.textContent?.trim() ?? null;
  return { ...m, open, confirm, disabled, box, approval, sheet: () => m.wrapper.findComponent(VoidLineSheet) };
}

describe('VoidLineSheet', () => {
  it('says what voiding means and offers the one-tap reasons, in Spanish too', async () => {
    const m = await setup({}, 'es');
    expect(m.find('pos-void-title').text()).toBe('Anular «Soup»');
    expect(m.find('pos-void-hint').text()).toBe(
      'Ya se envió a cocina. Sale de la cuenta y se guarda el motivo.',
    );
    expect(m.wrapper.findAll('.pos-sheet-chip').map((c) => c.text())).toEqual(['Error al pedir', 'El cliente lo cambia', 'Agotado', 'Pedido dos veces']);
    expect(m.box().placeholder).toBe('O escribe el motivo…');
    expect(m.confirm().text()).toBe('Anular artículo');
  });

  it('whoever voids reads nothing about a manager; whoever needs one reads so, in their language', async () => {
    const own = await setup();
    expect(own.find('pos-void-hint').text()).toBe('It was already sent to the kitchen. It comes off the check and the reason is kept.');
    expect(own.approval()).toBeNull();
    expect((await setup({}, 'en', EMPLOYEE)).approval()).toBe('A manager will have to approve this void.');
    expect((await setup({}, 'es', EMPLOYEE)).approval()).toBe('Un encargado tendrá que aprobar esta anulación.');
  });

  it('cannot void without a reason; a one-tap reason fills it and voids with it', async () => {
    const m = await setup();
    expect(m.disabled()).toBe(true);
    await click(m.find('pos-void-reason-soldOut').element);
    expect(m.box().value).toBe('Sold out');
    expect(m.disabled()).toBe(false);
    await click(m.confirm().element);
    expect(m.sheet().emitted('void')).toEqual([['Sold out']]);
  });

  it('a typed reason goes trimmed', async () => {
    const m = await setup();
    m.box().value = '  burnt ';
    m.box().dispatchEvent(new Event('input'));
    await settle();
    await click(m.confirm().element);
    expect(m.sheet().emitted('void')).toEqual([['burnt']]);
  });

  it('a refusal is read in the sheet', async () => {
    const m = await setup({ error: 'You do not have permission.' });
    expect(m.find('pos-void-error').text()).toBe('You do not have permission.');
  });
});

describe('VoidLineSheet: a reason typed or picked and not voided asks before the sheet closes (hub#3933, BASE-F05)', () => {
  const held: SheetCase = {
    sheet: VoidLineSheet,
    testid: 'pos-void',
    props: { name: 'Soup' },
    change: (m) => typeIn(m, 'pos-void-reason', 'burnt'),
    restore: (m) => typeIn(m, 'pos-void-reason', ''),
  };
  itAsksBeforeClosingWithSomethingIn(held);
  itTakesItsRefusalAwayOnAChange(held, 'pos-void-error');

  describe('a one-tap reason', () => {
    const held: SheetCase = {
      sheet: VoidLineSheet,
      testid: 'pos-void',
      props: { name: 'Soup' },
      change: (m) => click(m.inDoc('pos-void-reason-mistake')!),
      restore: (m) => typeIn(m, 'pos-void-reason', ''),
    };
    itAsksBeforeClosingWithSomethingIn(held);
    itTakesItsRefusalAwayOnAChange(held, 'pos-void-error');
  });
});
