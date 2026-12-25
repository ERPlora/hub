// The open-price sheet (SALE-F09): the amount typed on the keypad, «Section (VAT)» and «Add <amount>», which cannot be
// pressed without an amount; without a section it says «Choose the section» and, pressed, rings the sections. It hands
// the line up in cents with its department (or, without departments, its tax category): the server names the line
// after it. A refusal is read in the sheet.
import { describe, expect, it } from 'vitest';
import { h, ref } from 'vue';

import { click, expectWaitsForTheYen, mountSale, scrolledWhile, settle, taxSettings } from '../../__tests__/mount-sale';
import { expectHeard } from '../../../../../base/frontend/__tests__/native-button';
import { expectWindowSaysMoneyUnreadable } from '../../../../../base/frontend/__tests__/save-waits-for-money';
import { plain } from '../../lib/format';
import { page } from './__tests__/fixtures';
import OpenPriceSheet from './OpenPriceSheet.vue';
import { itAsksBeforeClosingWithSomethingIn, itTakesItsRefusalAwayOnAChange, pressKeys, type SheetCase } from './__tests__/unsaved-sheet';

const department = { id: 'd1', name: 'Fruta', tax_category_key: 'food', tax_category_name: 'Food', tax_rate_pct: '4.00', sort_order: 0 };

async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en', options: { business?: null; attachTo?: HTMLElement } = {}) {
  const open = ref(true);
  const extra = ref(props);
  const m = await mountSale(
    {
      setup: () => () =>
        h(OpenPriceSheet, { open: open.value, 'onUpdate:open': (v: boolean) => (open.value = v), pending: false, error: null, ...extra.value }),
    },
    { locale, ...options },
  );
  await settle();
  await m.live();
  const press = async (...keys: string[]) => {
    for (const key of keys) await click(m.find(`pos-key-${key}`).element);
  };
  const add = () => m.find('pos-open-price-add');
  const disabled = () => (add().element as HTMLElement & { disabled?: boolean }).disabled === true;
  const sheet = () => m.wrapper.findComponent(OpenPriceSheet);
  return { ...m, open, extra, press, add, disabled, sheet };
}

describe('OpenPriceSheet', () => {
  it('is «Open price» with the amount typed on top', async () => {
    const m = await setup({}, 'es');
    expect(m.find('pos-open-price-title').text()).toBe('Precio libre');
    expect(plain(m.find('pos-open-price-amount').text())).toBe('0,00 €');
    await m.press('1', '2', 'dot', '5');
    expect(plain(m.find('pos-open-price-amount').text())).toBe('12,50 €');
    expect(m.find('pos-open-price-department-label').text()).toBe('Sección (IVA)');
  });

  it('in the Canary Islands the section names the IGIC', async () => {
    const m = await setup({}, 'es');
    await m.result('tax.settings.get', taxSettings('igic'));
    expect(m.find('pos-open-price-department-label').text()).toBe('Sección (IGIC)');
  });

  it('«Add» waits for an amount, then hands the line up in cents with its department', async () => {
    const m = await setup({}, 'es');
    await m.result('sale.department.list', page([department]));
    await click(m.find('pos-department-d1').element);
    expect([m.disabled(), plain(m.add().text())]).toEqual([true, 'Añadir 0,00 €']);
    await m.press('3');
    expect([m.disabled(), plain(m.add().text())]).toEqual([false, 'Añadir 3,00 €']);
    await click(m.add().element);
    expect(m.sheet().emitted('add')).toEqual([[{ unit_price: 300, department_id: 'd1' }]]);
  });

  it('without a section it says so on the button, and pressed it rings the sections and brings them into view', async () => {
    const m = await setup({}, 'es', { attachTo: document.body });
    await m.result('sale.department.list', page([department]));
    await m.press('5');
    expect([m.disabled(), m.add().text()]).toEqual([false, 'Elige la sección']);
    await expectHeard(() => m.add().element, 'aria-disabled', 'true');
    const scrolled = await scrolledWhile(() => click(m.add().element));
    expect(m.sheet().emitted('add')).toBeUndefined();
    const sections = m.find('pos-departments').element;
    expect([sections.hasAttribute('data-pointed'), scrolled]).toEqual([true, [sections]]);
    await click(m.find('pos-department-d1').element);
    expect([sections.hasAttribute('data-pointed'), plain(m.add().text())]).toEqual([false, 'Añadir 5,00 €']);
    await expectHeard(() => m.add().element, 'aria-disabled', null);
    m.wrapper.unmount();
  });

  it('says «Choose the section» in English', async () => {
    const m = await setup();
    await m.press('5');
    expect(m.add().text()).toBe('Choose the section');
  });

  it('without departments the line goes with the tax category chosen in the app’s picker', async () => {
    const m = await setup();
    await m.press('5');
    await m.result('sale.department.list', page([]));
    await m.reopen();
    await m.result(
      'tax.category.list',
      page([{ id: 'k', key: 'food', name: 'Food', description: '', display_name: 'Food', display_description: '', is_system: true, is_active: true, rate_pct: '10.00', operation_class: 'subject' }]),
    );
    await click(m.find('pos-tax-category').element);
    await click(m.find('pos-tax-category-option').element);
    await click(m.add().element);
    expect(m.sheet().emitted('add')).toEqual([[{ unit_price: 500, tax_category_key: 'food' }]]);
  });

  it('a refusal is read in the sheet; while the line is on its way «Add» waits', async () => {
    const m = await setup({ error: 'You do not have permission.', pending: true });
    expect(m.find('pos-open-price-error').text()).toBe('You do not have permission.');
    expect(m.disabled()).toBe(true);
  });

  it('opens blank every time', async () => {
    const m = await setup();
    await m.press('9');
    m.open.value = false;
    await settle();
    m.open.value = true;
    await settle();
    expect(plain(m.find('pos-open-price-amount').text())).toBe('€0.00');
  });
});

/** The sheet with «1500» typed and a department chosen, `base.business.get` not answered (hub#921). */
async function typedBeforeTheMoney() {
  const m = await setup({}, 'en', { business: null });
  await m.press('1', '5', '0', '0');
  await m.result('sale.department.list', page([department]));
  await click(m.find('pos-department-d1').element);
  return m;
}

describe('OpenPriceSheet: before the business answers its money (hub#921)', () => {
  it('«Add» waits in grey and hands up no amount; once the yen arrives «1500» is 1500', async () => {
    const m = await typedBeforeTheMoney();
    await expectWaitsForTheYen(m, 'pos-open-price-add', () => m.sheet().emitted('add') ?? []);
    expect(plain(m.find('pos-open-price-amount').text())).toBe('¥1,500');
    await click(m.add().element);
    expect(m.sheet().emitted('add')).toEqual([[{ unit_price: 1500, department_id: 'd1' }]]);
  });
});

describe('OpenPriceSheet: a business whose money cannot be read (hub#938)', () => {
  it('says so with «Retry» instead of waiting in grey without a word; once the yen arrives «Add» lights up', async () => {
    const m = await typedBeforeTheMoney();
    await expectWindowSaysMoneyUnreadable(m, 'pos-open-price-add', () => m.sheet().emitted('add') ?? []);
  });
});

describe('OpenPriceSheet: an amount typed and not added asks before the sheet closes (hub#3933, BASE-F05)', () => {
  const held: SheetCase = {
    sheet: OpenPriceSheet,
    testid: 'pos-open-price',
    live: true,
    change: (m) => pressKeys(m, '5'),
    restore: (m) => pressKeys(m, 'clear'),
  };
  itAsksBeforeClosingWithSomethingIn(held);
  itTakesItsRefusalAwayOnAChange(held, 'pos-open-price-error');
});
