// The two selections of a station's window (WORKBOOK «Pantallas · Estaciones»; KITCHEN-F04): «Categories it receives»
// and «Single products», multiple, waiting while the catalogue loads, a note when it could not be read, and the notice
// of what moves or is left without a station, in line under them.
import { describe, expect, it } from 'vitest';

import { ionValue, mountKitchen } from '../__tests__/mount-kitchen';
import StationRoutingFields from './StationRoutingFields.vue';

type Select = HTMLElement & { label?: string; value?: unknown; disabled?: boolean; multiple?: boolean; interface?: string; fill?: string };

const OPTIONS = {
  categories: [
    { value: 'c-drinks', label: 'Drinks · at Bar' },
    { value: 'c-mains', label: 'Mains' },
  ],
  products: [{ value: 'p-burger', label: 'Burger' }],
};

async function fields(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountKitchen(StationRoutingFields, {
    props: { options: OPTIONS, picked: { categories: ['c-mains'], products: [] }, state: 'ready', notices: [], ...props },
    locale,
  });
  const select = (name: string) => m.inDoc(`kitchen-station-form-${name}`) as Select;
  const options = (name: string) => [...select(name).querySelectorAll('ion-select-option')].map((o) => o.textContent?.trim());
  return { ...m, select, options };
}

describe('StationRoutingFields', () => {
  it('offers the categories and the single products, several at once, outlined as every field of the window', async () => {
    const f = await fields();
    for (const [name, label] of [
      ['categories', 'Categories it receives'],
      ['products', 'Single products'],
    ]) {
      const select = f.select(name);
      expect([select.label, select.multiple, select.interface, select.fill, select.getAttribute('mode'), select.disabled]).toEqual([label, true, 'popover', 'outline', 'md', false]);
    }
    expect(f.options('categories')).toEqual(['Drinks · at Bar', 'Mains']);
    expect(f.select('categories').value).toEqual(['c-mains']);
  });

  it('tells which ones the person ticked', async () => {
    const f = await fields();
    await ionValue(f.select('categories'), ['c-mains', 'c-drinks']);
    await ionValue(f.select('products'), ['p-burger']);
    expect(f.wrapper.emitted('pick')).toEqual([
      ['categories', ['c-mains', 'c-drinks']],
      ['products', ['p-burger']],
    ]);
  });

  it('waits while the catalogue loads', async () => {
    const f = await fields({ state: 'loading' });
    expect([f.select('categories').disabled, f.select('products').disabled]).toEqual([true, true]);
    expect(f.inDoc('kitchen-station-form-catalog-error')).toBeNull();
  });

  it('says when the catalogue could not be read', async () => {
    const f = await fields({ state: 'failed' });
    const note = f.inDoc('kitchen-station-form-catalog-error')!;
    expect([note.textContent?.trim(), note.getAttribute('role')]).toEqual(['The catalogue could not be loaded. Close and open the window again.', 'alert']);
  });

  it('says what moves or is left without a station in a notice under the selections', async () => {
    const f = await fields({ notices: ['Drinks stops going to Bar', 'Mains goes to “No station”'] });
    const notice = f.inDoc('kitchen-station-form-routing-notice')!;
    expect(notice.querySelector('[role]')?.getAttribute('role')).toBe('status');
    const lines = notice.querySelectorAll('[data-testid=kitchen-station-form-routing-notice-line]');
    expect([...lines].map((line) => line.textContent?.trim())).toEqual(['Drinks stops going to Bar', 'Mains goes to “No station”']);
    const quiet = await fields();
    expect(quiet.inDoc('kitchen-station-form-routing-notice')).toBeNull();
  });

  it('speaks Spanish', async () => {
    const f = await fields({ state: 'failed' }, 'es');
    expect([f.select('categories').label, f.select('products').label]).toEqual(['Categorías que recibe', 'Productos sueltos']);
    expect(f.inDoc('kitchen-station-form-catalog-error')?.textContent?.trim()).toBe('No se ha podido cargar el catálogo. Cierra y vuelve a abrir la ventana.');
  });
});
