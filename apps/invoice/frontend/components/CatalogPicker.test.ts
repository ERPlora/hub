// «Add from the catalog» on a sheet's table (INVOICE-F47): a button that is only its icon, offered while Inventory or
// Services is on for the person and the catalog names a source they can take from; it opens a search of the products
// and services, each with its price without tax and what it is, and the one chosen becomes an item at the end.
import { Combo, type ComboOption } from '@erplora/ui/components';
import type { SessionMe } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import { iconOnly, iconOnlyNamed } from '../../../../base/frontend/__tests__/icon-only';
import { expectHeard } from '../../../../base/frontend/__tests__/native-button';
import { click, flush, mountInvoice, OWNER } from '../__tests__/mount-invoice';
import type { Answers } from '../../../../base/frontend/__tests__/mount-in-shell';
import { INVOICE_SHEET, QUOTE_SHEET, type SheetReads } from '../lib/sheetReads';
import type { CatalogItemOut, CatalogItemsOut } from '../operations/catalog';
import CatalogPicker from './CatalogPicker.vue';

const EUR = { currency: 'EUR', decimals: 2 };
const PATH = '/api/invoice/catalog_items';
const SHAMPOO: CatalogItemOut = { source: 'product', id: 'p1', description: 'Shampoo', sku: 'SH-1', unit_price: 1000, tax_rate: '21.00', tax_category_key: 'product.generic', no_tax_rule: '' };
const HAIRCUT: CatalogItemOut = { source: 'service', id: 's1', description: 'Haircut', sku: '', unit_price: 1500, tax_rate: '21.00', tax_category_key: 'service.generic', no_tax_rule: '' };
const MISSING = '“Tax advice” cannot be added yet: no tax rule applies to its tax category “Service — general” here. Create its rule in Taxes › Rules.';
const ADVICE: CatalogItemOut = { ...HAIRCUT, id: 's2', description: 'Tax advice', unit_price: null, tax_rate: null, no_tax_rule: MISSING };
const BOTH: CatalogItemsOut = { sources: ['product', 'service'], rows: [HAIRCUT, SHAMPOO], apps_not_on: [] };

function seller(apps: SessionMe['apps'], permissions: string[]): SessionMe {
  return { ...OWNER, apps, permissions: [...OWNER.permissions, ...permissions] };
}

const SELLER = seller(
  [
    { label: 'inventory', state: 'on' },
    { label: 'service', state: 'on' },
  ],
  ['inventory.view_product', 'service.view_service'],
);

interface Options {
  session?: SessionMe;
  answers?: Answers;
  locale?: 'en' | 'es';
  attachTo?: HTMLElement;
  read?: SheetReads['catalog'];
  path?: string;
}

async function setup(options: Options = {}) {
  const path = options.path ?? PATH;
  const m = await mountInvoice(CatalogPicker, {
    props: { money: EUR, read: options.read ?? INVOICE_SHEET.catalog },
    session: options.session ?? SELLER,
    locale: options.locale,
    attachTo: options.attachTo,
    answers: options.answers ?? { [path]: [200, BOTH] },
  });
  await flush();
  const asked = () => m.sent().filter((sent) => sent.path === path);
  const combo = () => m.wrapper.findComponent(Combo);
  const search = (query: string) => (combo().props('search') as (text: string) => Promise<ComboOption[]>)(query);
  return { ...m, asked, combo, search };
}

describe('CatalogPicker', () => {
  it('offers a button that is only its icon once the catalog names a source the person can take from', async () => {
    const s = await setup();
    expect(s.asked().map((sent) => sent.query)).toEqual([{ limit: '1' }]);
    expect(iconOnly(s.find('sheet-add-catalog'))).toEqual(iconOnlyNamed('Add from the catalog'));
    expect(s.find('sheet-add-catalog').attributes('aria-expanded')).toBe('false');
    expect(s.combo().exists()).toBe(false);
  });

  it('searches with the read of its sheet: a quote’s, with the permissions of quotes', async () => {
    const s = await setup({ read: QUOTE_SHEET.catalog, path: '/api/invoice/quotes/catalog' });
    expect(s.asked().map((sent) => sent.query)).toEqual([{ limit: '1' }]);
    await click(s.find('sheet-add-catalog').element);
    await flush();
    expect((await s.search('sha')).map((option) => option.label)).toEqual(['Haircut', 'Shampoo']);
    expect(s.sent().filter((sent) => sent.path === PATH)).toEqual([]);
  });

  it('says its button in Spanish', async () => {
    const s = await setup({ locale: 'es' });
    expect(iconOnly(s.find('sheet-add-catalog'))).toEqual(iconOnlyNamed('Añadir del catálogo'));
  });

  it('offers it with only one of the two apps on and readable for the person', async () => {
    for (const session of [seller([{ label: 'inventory', state: 'on' }], ['inventory.view_product']), seller([{ label: 'service', state: 'on' }], ['service.view_service'])]) {
      const s = await setup({ session });
      expect(s.find('sheet-add-catalog').exists()).toBe(true);
    }
  });

  it('offers nothing, and asks nothing, while neither Inventory nor Services is on and readable for the person', async () => {
    for (const session of [seller([], ['inventory.view_product']), seller([{ label: 'inventory', state: 'off' }], ['inventory.view_product']), seller([{ label: 'service', state: 'on' }], [])]) {
      const s = await setup({ session });
      expect(s.find('sheet-add-catalog').exists()).toBe(false);
      expect(s.asked()).toEqual([]);
    }
  });

  it('offers nothing when the catalog names no source the person can take from', async () => {
    const s = await setup({ answers: { [PATH]: [200, { sources: [], rows: [] }] } });
    expect(s.asked()).toHaveLength(1);
    expect(s.find('sheet-add-catalog').exists()).toBe(false);
  });

  it('stays the same when the answer names the apps that are not on', async () => {
    const inventory = { id: 'inventory', name: 'Inventory', summary: '', state: 'off', mandatory: false, may_turn_on: true };
    const none = await setup({ answers: { [PATH]: [200, { sources: [], rows: [], apps_not_on: [inventory] }] } });
    expect(none.find('sheet-add-catalog').exists()).toBe(false);
    const services = await setup({ answers: { [PATH]: [200, { sources: ['service'], rows: [HAIRCUT], apps_not_on: [inventory] }] } });
    expect(services.find('sheet-add-catalog').exists()).toBe(true);
    expect(document.body.textContent).not.toContain('Inventory');
  });

  it('still offers it when that first question fails: the search says so itself', async () => {
    const s = await setup({ answers: { [PATH]: [500, { error: { code: 'server_error', message: 'Down' } }] } });
    expect(s.find('sheet-add-catalog').exists()).toBe(true);
  });

  it('opens a search of the products and services, each with its price without tax and what it is', async () => {
    const s = await setup();
    await click(s.find('sheet-add-catalog').element);
    expect(s.find('sheet-add-catalog').attributes('aria-expanded')).toBe('true');
    expect(s.combo().props()).toMatchObject({ label: 'Product or service' });
    expect(await s.search(' cut ')).toEqual([
      { id: 's1', label: 'Haircut', hint: '€15.00 · Service' },
      { id: 'p1', label: 'Shampoo', hint: '€10.00 · Product' },
    ]);
    expect(s.asked().at(-1)?.query).toEqual({ search: 'cut' });
    await s.search('');
    expect(s.asked().at(-1)?.query).toEqual({});
  });

  it('says «No matches», like every search of the Hub, for a name nothing has and for a catalog with nothing in it', async () => {
    const said = () => document.querySelector('[data-testid="sheet-catalog-empty"]')?.textContent?.trim();
    const s = await setup({ attachTo: document.body, answers: { [PATH]: [200, { sources: ['service'], rows: [] }] } });
    await click(s.find('sheet-add-catalog').element);
    await vi.waitFor(() => expect(said()).toBe('No matches'));
    s.combo().get('ion-input').element.dispatchEvent(new CustomEvent('ionInput', { detail: { value: 'zzz' } }));
    await vi.waitFor(() => expect(s.asked().at(-1)?.query).toEqual({ search: 'zzz' }));
    await vi.waitFor(() => expect(said()).toBe('No matches'));
    s.wrapper.unmount();
  });

  it('a search the catalog cannot answer fails, for the search to say so', async () => {
    const s = await setup();
    await click(s.find('sheet-add-catalog').element);
    s.answerBy({ [PATH]: [500, { error: { code: 'server_error', message: 'Down' } }] });
    await expect(s.search('cut')).rejects.toBeTruthy();
  });

  it('makes the one chosen an item and empties the search for the next one', async () => {
    const s = await setup();
    await click(s.find('sheet-add-catalog').element);
    await s.search('');
    s.combo().vm.$emit('update:modelValue', { id: 'p1', label: 'Shampoo' });
    await flush();
    expect(s.wrapper.emitted('pick')).toEqual([
      [{ kind: 'item', description: 'Shampoo', quantity: '1', price: '10.00', taxRate: '21', taxCategoryKey: 'product.generic', productId: 'p1' }],
    ]);
    expect(s.combo().props('modelValue')).toBeNull();
  });

  it('shows one whose tax category has no rule yet and, when it is chosen, says what is missing instead of adding it', async () => {
    const s = await setup({ answers: { [PATH]: [200, { sources: ['service'], rows: [ADVICE, HAIRCUT] }] } });
    await click(s.find('sheet-add-catalog').element);
    expect((await s.search('')).map((option) => option.hint)).toEqual(['Tax rule missing · Service', '€15.00 · Service']);
    s.combo().vm.$emit('update:modelValue', { id: 's2', label: 'Tax advice' });
    await flush();
    expect(s.wrapper.emitted('pick')).toBeUndefined();
    expect(s.combo().props()).toMatchObject({ errorText: MISSING, modelValue: null });
  });

  it('takes that notice away with the next search', async () => {
    const s = await setup({ answers: { [PATH]: [200, { sources: ['service'], rows: [ADVICE, HAIRCUT] }] } });
    await click(s.find('sheet-add-catalog').element);
    await s.search('');
    s.combo().vm.$emit('update:modelValue', { id: 's2', label: 'Tax advice' });
    await flush();
    await s.search('hair');
    await flush();
    expect(s.combo().props('errorText')).toBeUndefined();
  });

  it('says in Spanish that the tax rule is missing', async () => {
    const s = await setup({ locale: 'es', answers: { [PATH]: [200, { sources: ['service'], rows: [ADVICE] }] } });
    await click(s.find('sheet-add-catalog').element);
    expect((await s.search('')).map((option) => option.hint)).toEqual(['Falta su regla de impuestos · Servicio']);
  });

  it('closes the search with its button', async () => {
    const s = await setup();
    await click(s.find('sheet-add-catalog').element);
    await click(s.find('sheet-add-catalog').element);
    expect(s.combo().exists()).toBe(false);
    expect(s.find('sheet-add-catalog').attributes('aria-expanded')).toBe('false');
  });

  it('a screen reader hears its button expanded while the search is open', async () => {
    const s = await setup({ attachTo: document.body });
    const button = () => s.find('sheet-add-catalog').element;
    await expectHeard(button, 'aria-expanded', 'false');
    await click(button());
    await expectHeard(button, 'aria-expanded', 'true');
    s.wrapper.unmount();
  });
});
