// The sort-categories window (WORKBOOK «Categorías», INVENTORY-F37): every category in the till's order, one per
// row, dragged by its handle or moved with «Move up» / «Move down». «Save» sends the whole strip at once
// (inventory.category.reorder) and closes; a strip that changed meanwhile is refused whole and the window loads the
// current list again; another refusal keeps the moved order to save again. «Cancel» or the «×» with something moved
// ask «Discard changes?» first; a failed load says so with Retry.
import { ReorderList } from '@erplora/ui/components';
import { afterEach, describe, expect, it } from 'vitest';

import { category, flush, mountInventory, ok, page, refusal } from '../__tests__/mount-inventory';
import CategoryReorderModal from './CategoryReorderModal.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

const STRIP = [
  category({ id: 'c1', name: 'Drinks', order: 0 }),
  category({ id: 'c2', name: 'Food', order: 1 }),
  category({ id: 'c3', name: 'Wines', order: 2 }),
];

type Api = (call: { url: string; init: { method?: string; body?: unknown } }) => Response;

/** Answers the list paged in the till's order, and the reorder with the strip saved; a test overrides either. */
function answers(rows: ReturnType<typeof category>[], reorder?: () => Response): Api {
  return (call) => {
    const u = new URL(call.url, 'http://a.localhost');
    if (u.pathname === '/api/inventory/categories/reorder') return (reorder ?? (() => ok({ categories: rows })))();
    const offset = Number(u.searchParams.get('offset') ?? '0');
    const limit = Number(u.searchParams.get('limit') ?? '100');
    return ok(page(rows.slice(offset, offset + limit), rows.length, limit, offset));
  };
}

interface Options {
  rows?: ReturnType<typeof category>[];
  reorder?: () => Response;
  api?: Api;
  locale?: 'en' | 'es';
}

async function setup(options: Options = {}) {
  const rows = options.rows ?? STRIP;
  const m = await mountInventory(CategoryReorderModal, {
    props: { open: true },
    locale: options.locale ?? 'en',
    attach: true,
    api: options.api ?? answers(rows, options.reorder),
  });
  await flush();
  const el = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const strip = () => m.wrapper.findComponent(ReorderList);
  const labels = () => (strip().props('items') as { id: string; label: string }[]).map((i) => i.label);
  async function move(ids: string[]) {
    strip().vm.$emit('reorder', ids);
    await flush();
  }
  async function submit() {
    el('inventory-category-reorder-submit')!.click();
    await flush();
  }
  const disabled = (id: string) => (el(id) as HTMLElement & { disabled?: boolean })?.disabled;
  return { ...m, el, strip, labels, move, submit, disabled };
}

/** A moved strip whose save the API refuses with «Nope»: the refusal is on screen. */
async function refused() {
  const s = await setup({ reorder: () => refusal(422, 'invalid_payload', 'Nope') });
  await s.move(['c3', 'c1', 'c2']);
  await s.submit();
  expect(s.el('inventory-category-reorder-error')?.textContent).toContain('Nope');
  return s;
}

describe('CategoryReorderModal', () => {
  it('fetches every category in the till’s order and paints them as a strip', async () => {
    const s = await setup();
    const [call] = s.calls('/api/inventory/categories');
    expect(s.query(call)).toEqual({ sort: 'order', limit: '100', offset: '0' });
    expect(s.labels()).toEqual(['Drinks', 'Food', 'Wines']);
    expect(s.el('inventory-category-reorder')?.getAttribute('aria-label')).toBe('Sort categories');
    expect(s.el('inventory-category-reorder-submit')?.textContent?.trim()).toBe('Save');
    expect(s.el('inventory-category-reorder-cancel')?.textContent?.trim()).toBe('Cancel');
  });

  it('pages through more than a hundred categories', async () => {
    const rows = Array.from({ length: 120 }, (_, i) => category({ id: `c${i}`, name: `Cat ${i}`, order: i }));
    const s = await setup({ rows });
    expect(s.calls('/api/inventory/categories').map((c) => s.query(c).offset)).toEqual(['0', '100']);
    expect((s.strip().props('items') as unknown[]).length).toBe(120);
  });

  it('Save sends the whole strip in the moved order and closes', async () => {
    const s = await setup();
    await s.move(['c3', 'c1', 'c2']);
    await s.submit();
    const [call] = s.calls('/api/inventory/categories/reorder');
    expect(call.init.method).toBe('POST');
    expect(s.body(call)).toEqual({ categories: [{ id: 'c3' }, { id: 'c1' }, { id: 'c2' }] });
    expect(s.wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('a strip that changed meanwhile is refused whole: the message shows and the current list loads again', async () => {
    let current = STRIP;
    const grown = [...STRIP, category({ id: 'c4', name: 'Starters', order: 3 })];
    const api: Api = (call) => {
      const u = new URL(call.url, 'http://a.localhost');
      if (u.pathname === '/api/inventory/categories/reorder') {
        current = grown;
        return refusal(409, 'inventory.category_reorder_mismatch', 'The categories changed while you were ordering them: review the order and save again.');
      }
      const offset = Number(u.searchParams.get('offset') ?? '0');
      return ok(page(current.slice(offset, offset + 100), current.length, 100, offset));
    };
    const s = await setup({ api });
    await s.move(['c3', 'c1', 'c2']);
    await s.submit();
    expect(s.el('inventory-category-reorder-error')?.textContent).toContain('The categories changed while you were ordering them');
    expect(s.calls('/api/inventory/categories').length).toBe(2);
    expect(s.labels()).toEqual(['Drinks', 'Food', 'Wines', 'Starters']);
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
  });

  it('another refusal keeps the moved order to save again', async () => {
    const s = await refused();
    expect(s.labels()).toEqual(['Wines', 'Drinks', 'Food']);
    await s.submit();
    const calls = s.calls('/api/inventory/categories/reorder');
    expect(calls.length).toBe(2);
    expect(s.body(calls[1])).toEqual({ categories: [{ id: 'c3' }, { id: 'c1' }, { id: 'c2' }] });
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
  });

  it('reopening after a refused save clears the old refusal', async () => {
    const s = await refused();
    await s.wrapper.setProps({ open: false });
    await flush();
    await s.wrapper.setProps({ open: true });
    await flush();
    expect(s.el('inventory-category-reorder-error')).toBeNull();
    expect(s.labels()).toEqual(['Drinks', 'Food', 'Wines']);
  });

  it('a failed load says so with Retry, Save off; Retry loads the strip', async () => {
    const s = await setup({ api: () => refusal(500, 'inventory.boom', 'msg inventory.boom') });
    expect(s.el('inventory-category-reorder-load-error')?.textContent).toContain('msg inventory.boom');
    expect(s.disabled('inventory-category-reorder-submit')).toBe(true);
    s.net.onApi(answers(STRIP));
    s.el('inventory-category-reorder-retry')!.click();
    await flush();
    expect(s.labels()).toEqual(['Drinks', 'Food', 'Wines']);
    expect(s.disabled('inventory-category-reorder-submit')).toBe(false);
  });

  it('Cancel with nothing moved closes without saving', async () => {
    const s = await setup();
    s.el('inventory-category-reorder-cancel')!.click();
    await flush();
    expect(s.calls('/api/inventory/categories/reorder').length).toBe(0);
    expect(s.wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    expect(s.el('inventory-category-reorder')?.getAttribute('aria-label')).toBe('Ordenar categorías');
    expect(s.el('inventory-category-reorder-submit')?.textContent?.trim()).toBe('Guardar');
    expect(s.el('inventory-category-reorder-cancel')?.textContent?.trim()).toBe('Cancelar');
  });
});

describe('CategoryReorderModal: Android Back with something moved (BASE-F05)', () => {
  it('as opened closes; a move asks; restored as opened closes again', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.el('inventory-category-reorder'),
      change: () => s.move(['c3', 'c1', 'c2']),
      restore: () => s.move(['c1', 'c2', 'c3']),
    });
  });
});
