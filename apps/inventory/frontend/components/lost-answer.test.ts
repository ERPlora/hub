// The answer of a write lost on its way (INVENTORY-F01, F06, F13, F15): the server did it, the connection was cut and
// pressing again did it twice. The window says that it could not be confirmed, and pressing again is the same attempt,
// which the server answers with what it had made. Opened again, it is another one.
import { afterEach, describe, expect, it } from 'vitest';

import { typeText } from '../__tests__/ionic-controls';
import { category, flush, mountInventory, ok, product, UNITS } from '../__tests__/mount-inventory';
import { searches, setup as productForm } from '../__tests__/product-form';
import CategoryFormModal from './CategoryFormModal.vue';
import StockModal from './StockModal.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

type Locale = 'en' | 'es';
type Mounted = Pick<Awaited<ReturnType<typeof mountInventory>>, 'net' | 'calls' | 'body' | 'wrapper'>;

interface Window {
  path: string;
  submit: string;
  key: RegExp;
  said: Record<Locale, string>;
  made: unknown;
  open: (locale: Locale) => Promise<Mounted>;
  fill: () => Promise<void>;
}

const el = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const type = (id: string, value: string) => typeText(el, id, value);

async function stock(kind: 'receive' | 'write_off', locale: Locale) {
  const m = await mountInventory(StockModal, { props: { open: true, kind, product: product(), units: UNITS.rows }, locale, attach: true });
  await m.live();
  return m;
}

let filled: (() => Promise<void>) | undefined;

const WINDOWS: Record<string, Window> = {
  'Record receipt': {
    path: '/api/inventory/stock/receive',
    submit: 'inventory-stock-form-submit',
    key: /^stock-reception-[0-9a-f-]{36}$/,
    said: {
      en: 'We couldn’t confirm whether the goods were received. Recording them again won’t bring them in twice.',
      es: 'No hemos podido confirmar si la mercancía se recibió. Si vuelves a registrarla no entrará dos veces.',
    },
    made: { rows: [product()] },
    open: (locale) => stock('receive', locale),
    fill: () => type('inventory-stock-qty', '10'),
  },
  'Write off': {
    path: '/api/inventory/stock/write_off',
    submit: 'inventory-stock-form-submit',
    key: /^stock-write-off-[0-9a-f-]{36}$/,
    said: {
      en: 'We couldn’t confirm whether the stock was written off. Writing it off again won’t take it out twice.',
      es: 'No hemos podido confirmar si el stock se dio de baja. Si vuelves a darlo de baja no se restará dos veces.',
    },
    made: product(),
    open: (locale) => stock('write_off', locale),
    fill: async () => {
      await type('inventory-stock-qty', '2');
      await type('inventory-stock-reason', 'broken');
    },
  },
  'New category': {
    path: '/api/inventory/categories',
    submit: 'inventory-category-form-submit',
    key: /^category-[0-9a-f-]{36}$/,
    said: {
      en: 'We couldn’t confirm whether the category was created. Saving again won’t create it twice.',
      es: 'No hemos podido confirmar si la categoría se creó. Si vuelves a guardar no se duplicará.',
    },
    made: category(),
    open: async (locale) => {
      const m = await mountInventory(CategoryFormModal, { props: { open: true, category: null }, locale, attach: true, api: searches([]) });
      await m.live();
      return m;
    },
    fill: () => type('inventory-category-name', 'Wines'),
  },
  'New product': {
    path: '/api/inventory/products',
    submit: 'inventory-product-form-submit',
    key: /^product-[0-9a-f-]{36}$/,
    said: {
      en: 'We couldn’t confirm whether the product was created. Saving again won’t create it twice.',
      es: 'No hemos podido confirmar si el producto se creó. Si vuelves a guardar no se duplicará.',
    },
    made: product(),
    open: async (locale) => {
      const m = await productForm({}, { locale });
      filled = async () => {
        await m.type('inventory-product-name', 'Coffee');
        await m.type('inventory-product-price', '2,20');
        await m.choose('inventory-product-tax', 'product.generic');
      };
      return m;
    },
    fill: () => filled!(),
  },
};

describe.each(Object.entries(WINDOWS))('«%s» whose answer is lost on its way', (_name, window) => {
  const error = () => el(window.submit.replace(/submit$/, 'error'))?.textContent?.trim();

  async function setup(locale: Locale = 'en') {
    const m = await window.open(locale);
    let cut = true;
    m.net.onApi((call) => {
      if ((call.init.method ?? 'GET') === 'GET') return searches([])(call);
      return cut ? Promise.reject(new TypeError('Failed to fetch')) : ok(window.made);
    });
    const press = async () => {
      el(window.submit)!.click();
      await flush();
    };
    const keys = () => m.calls(window.path).filter((c) => c.init.method === 'POST').map((c) => (m.body(c) as { attempt_key: string }).attempt_key);
    await window.fill();
    await press();
    return { ...m, press, keys, connect: () => (cut = false) };
  }

  it.each(['en', 'es'] as const)('says that it could not be confirmed (%s)', async (locale) => {
    await setup(locale);
    expect(error()).toBe(window.said[locale]);
  });

  it('is the same attempt when pressed again, and closes', async () => {
    const s = await setup();
    s.connect();
    await s.press();
    const [lost, again] = s.keys();
    expect(lost).toMatch(window.key);
    expect(again).toBe(lost);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('opened again, is another attempt', async () => {
    const s = await setup();
    await s.wrapper.setProps({ open: false });
    await s.wrapper.setProps({ open: true });
    await flush();
    expect(error()).toBeUndefined();
    await window.fill();
    await s.press();
    const [lost, reopened] = s.keys();
    expect(reopened).toMatch(window.key);
    expect(reopened).not.toBe(lost);
  });
});
