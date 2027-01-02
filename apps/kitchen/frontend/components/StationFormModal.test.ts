// A station's dialog (WORKBOOK «Pantallas · Estaciones»; KITCHEN-F01, F02, F04): Name («e.g. Grill»), Colour,
// Destination (screen and paper, screen only, paper only), Printer role (Kitchen, Bar), Printer (the printer of
// its role, or one of the business's printers, `kitchen.station.printers`), the categories and the single products
// it receives (`kitchen.routing.catalog`) and Active; «Create station» or, editing, «Save» with only what changed, the
// station first and then what it receives (`kitchen.routing.replace`). A refusal (a name taken, a station switched off)
// shows in the dialog.
import { describe, expect, it } from 'vitest';

import { leaveOf } from '../../../../base/frontend/__tests__/leaving-window';
import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { itTellsTheCorrectedFieldApart } from '../../../../base/frontend/__tests__/same-words-refusal';
import { unsavedChangesIn } from '../../../../base/frontend/lib/system-back';
import { station } from '../__tests__/kitchen';
import { click, ionChecked, ionValue, mountKitchen, settle } from '../__tests__/mount-kitchen';
import type { StationOut } from '../../../../frontend/generated/operation-types/kitchen';
import StationFormModal from './StationFormModal.vue';

type Control = HTMLElement & { label?: string; value?: unknown; checked?: boolean; disabled?: boolean; placeholder?: string; errorText?: string };

const PRINTERS = '/api/kitchen/stations/printers';
const CATALOG = '/api/kitchen/routing/catalog';
const REPLACE = '/api/kitchen/routing/replace';
/** The business's printers, as Kitchen reads them from Printing. */
const ITS_PRINTERS: Record<string, [number, unknown]> = { [PRINTERS]: [200, { names: ['Barra', 'Cocina 2'] }] };
/** Inventory's catalogue: the Mains go to the station being edited, the Drinks to the Bar. */
const CATALOGUE = {
  categories: [
    { id: 'c-drinks', name: 'Drinks', station_id: 'st-bar', station_name: 'Bar' },
    { id: 'c-mains', name: 'Mains', station_id: 'st-1', station_name: 'Grill' },
  ],
  products: [{ id: 'p-burger', name: 'Burger', sku: 'BUR', station_id: null, station_name: null }],
};
const ITS: Record<string, [number, unknown]> = { ...ITS_PRINTERS, [CATALOG]: [200, CATALOGUE] };
const INACTIVE_TEXT = 'That station is switched off: switch it on or choose another one.';
const GONE = { error: { code: 'kitchen.product_not_found', message: 'That product does not exist in the catalogue.' } };
const SAVED_NOT_RECEIVING = 'The station was saved; what it receives was not:';

async function form(current: StationOut | null, answers: Record<string, [number, unknown]> = ITS, locale: 'en' | 'es' = 'en') {
  const m = await mountKitchen(StationFormModal, { props: { open: false, station: current }, answers, locale });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.wrapper.setProps({ open: true });
  await settle();
  const field = (name: string) => m.inDoc(`kitchen-station-form-${name}`) as Control;
  const options = (name: string) => [...field(name).querySelectorAll('ion-select-option')].map((o) => o.textContent?.trim());
  const posted = () => m.sent().filter((call) => call.method === 'POST');
  return { ...m, field, options, posted, closed: () => m.wrapper.props('open') === false };
}

describe('StationFormModal', () => {
  it('a new station asks its name and how it prints, and comes back created', async () => {
    const created = station('st-9', { name: 'Bar' });
    const f = await form(null, { ...ITS_PRINTERS, '/api/kitchen/stations': [201, created] });
    expect(f.inDoc('kitchen-station-form')?.getAttribute('aria-label')).toBe('Add station');
    expect(f.field('name').placeholder).toBe('e.g. Grill');
    expect(await markedOnPress(f.field('submit'))).toEqual(['name']);
    await ionValue(f.field('name'), ' Bar ', 'ionInput');
    await ionValue(f.field('color'), '#1971C2');
    await ionValue(f.field('destination'), 'printer');
    await ionValue(f.field('printer_usage'), 'bar');
    await ionValue(f.field('printer_name'), 'Barra');
    expect(f.field('submit').textContent?.trim()).toBe('Create station');
    await click(f.field('submit'));
    expect(f.posted()).toEqual([
      {
        method: 'POST',
        path: '/api/kitchen/stations',
        query: {},
        body: { name: 'Bar', color: '#1971C2', destination: 'printer', printer_usage: 'bar', printer_name: 'Barra', is_active: true },
      },
    ]);
    expect(f.wrapper.emitted('saved')?.[0]?.[0]).toEqual(created);
    expect(f.closed()).toBe(true);
  });

  it('editing says which station and sends only what changed', async () => {
    const f = await form(station('st-1', { name: 'Grill' }), { ...ITS_PRINTERS, '/api/kitchen/stations/update': [200, station('st-1')] });
    expect(f.inDoc('kitchen-station-form')?.getAttribute('aria-label')).toBe('Edit station · Grill');
    expect(f.field('submit').textContent?.trim()).toBe('Save');
    await ionChecked(f.field('is_active'), false);
    await click(f.field('submit'));
    expect(f.posted().map((call) => call.body)).toEqual([{ station_id: 'st-1', is_active: false }]);
  });

  it('offers the printer of its role and the business\'s printers, read from Printing as it opens', async () => {
    const f = await form(null);
    expect(f.sent()[0]).toMatchObject({ method: 'GET', path: PRINTERS });
    expect(f.field('printer_name').label).toBe('Printer');
    expect(f.field('printer_name').value).toBe('');
    expect(f.options('printer_name')).toEqual(['Printer of its role', 'Barra', 'Cocina 2']);
  });

  it('a printer the business no longer has stays chosen and says so', async () => {
    const f = await form(station('st-1', { printer_name: 'Kitchen' }));
    expect(f.field('printer_name').value).toBe('Kitchen');
    expect(f.options('printer_name')).toEqual(['Printer of its role', 'Barra', 'Cocina 2', 'Kitchen (not in Printing)']);
  });

  it('without printers to choose it says where to add one', async () => {
    const f = await form(null, { [PRINTERS]: [200, { names: [] }] });
    expect(f.options('printer_name')).toEqual(['Printer of its role']);
    expect((f.field('printer_name') as Control & { helperText?: string }).helperText).toBe('Add a printer in Printing to choose one.');
  });

  it('when the printers cannot be read it says so and still saves on the printer of its role', async () => {
    const f = await form(null, { [PRINTERS]: [500, { error: { code: 'error', message: 'Down' } }], '/api/kitchen/stations': [201, station('st-9')] });
    expect((f.field('printer_name') as Control & { helperText?: string }).helperText).toBe('The printers could not be loaded. Close and open the window again.');
    await ionValue(f.field('name'), 'Grill', 'ionInput');
    await click(f.field('submit'));
    expect(f.posted()[0].body).toMatchObject({ name: 'Grill', printer_name: '' });
  });

  it('keeps a colour that is not one of the palette', async () => {
    const f = await form(station('st-1', { color: '#123456' }));
    const options = [...f.field('color').querySelectorAll('ion-select-option')].map((o) => o.textContent?.trim());
    expect(options).toContain('Custom (#123456)');
  });

  it('a taken name is said under it and nothing closes; corrected, it goes', async () => {
    const taken = 'There is already a station with that name. Choose a different name.';
    const f = await form(null, { ...ITS_PRINTERS, '/api/kitchen/stations': [409, { error: { code: 'kitchen.station_name_taken', message: taken, fields: { name: taken } } }] });
    await ionValue(f.field('name'), 'Grill', 'ionInput');
    await click(f.field('submit'));
    expect([f.field('name').errorText, f.inDoc('kitchen-station-form-error')?.textContent ?? null]).toEqual([taken, null]);
    expect(f.closed()).toBe(false);
    f.field('name').dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
    expect([f.field('name').errorText || '', f.inDoc('kitchen-station-form-error')?.textContent ?? null]).toEqual(['', null]);
  });

  it('speaks Spanish', async () => {
    const f = await form(null, ITS_PRINTERS, 'es');
    expect(f.field('name').placeholder).toBe('p. ej. Plancha');
    const destinations = [...f.field('destination').querySelectorAll('ion-select-option')].map((o) => o.textContent?.trim());
    expect(destinations).toEqual(['Pantalla y papel', 'Solo pantalla', 'Solo papel']);
    expect(f.field('printer_name').label).toBe('Impresora');
    expect(f.options('printer_name')).toEqual(['La impresora de su función', 'Barra', 'Cocina 2']);
  });

  it('speaks Spanish of a printer the business no longer has and of none to choose', async () => {
    const missing = await form(station('st-1', { printer_name: 'Kitchen' }), ITS_PRINTERS, 'es');
    expect(missing.options('printer_name').at(-1)).toBe('Kitchen (no está en Impresión)');
    const none = await form(null, { [PRINTERS]: [200, { names: [] }] }, 'es');
    expect((none.field('printer_name') as Control & { helperText?: string }).helperText).toBe('Añade una impresora en Impresión para elegirla.');
  });
});

describe('StationFormModal: fields refused with the same words (hub#888)', () => {
  itTellsTheCorrectedFieldApart(['name', 'printer_name'], async (locale, refusal) => {
    const f = await form(null, { ...ITS_PRINTERS, '/api/kitchen/stations': [422, refusal] }, locale);
    await ionValue(f.field('name'), 'Grill', 'ionInput');
    await ionValue(f.field('printer_name'), 'Cocina 2');
    return { field: f.field, send: () => click(f.field('submit')), settle };
  }, 'printer_name');
});

describe('StationFormModal: Android Back with unsaved changes (hub#1020, BASE-F05)', () => {
  it('as opened closes; a change asks; restored as opened closes again', async () => {
    const f = await form(null);
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => f.inDoc('kitchen-station-form'),
      change: () => ionValue(f.field('name'), 'Bar', 'ionInput'),
      restore: () => ionValue(f.field('name'), '', 'ionInput'),
    });
  });
});

/** A new station «Bar», given the Drinks, saved: the calls it makes once created (as `st-9`). */
async function addBarWithDrinks(f: Awaited<ReturnType<typeof form>>): Promise<void> {
  await ionValue(f.field('name'), 'Bar', 'ionInput');
  await ionValue(f.field('categories'), ['c-drinks']);
  await click(f.field('submit'));
}
const BAR_CREATED = ['/api/kitchen/stations', expect.objectContaining({ name: 'Bar' })];
const BAR_GETS_DRINKS = [REPLACE, { station_id: 'st-9', category_ids: ['c-drinks'], product_ids: [] }];

describe('StationFormModal: what the station receives (KITCHEN-F04)', () => {
  it('ticks what goes to the station and saves only what it receives when nothing else changed', async () => {
    const f = await form(station('st-1', { name: 'Grill' }), { ...ITS, [REPLACE]: [200, station('st-1', { category_names: ['Drinks', 'Mains'] })] });
    expect(f.field('categories').value).toEqual(['c-mains']);
    await ionValue(f.field('categories'), ['c-mains', 'c-drinks']);
    expect(f.inDoc('kitchen-station-form-routing-notice')?.textContent).toContain('Drinks stops going to Bar');
    await click(f.field('submit'));
    expect(f.posted().map((call) => [call.path, call.body])).toEqual([
      [REPLACE, { station_id: 'st-1', category_ids: ['c-mains', 'c-drinks'], product_ids: [] }],
    ]);
    expect(f.wrapper.emitted('saved')?.[0]?.[0]).toMatchObject({ category_names: ['Drinks', 'Mains'] });
    expect(f.closed()).toBe(true);
  });

  it('saves the station first and then what it receives', async () => {
    const f = await form(station('st-1', { name: 'Grill' }), { ...ITS, '/api/kitchen/stations/update': [200, station('st-1')], [REPLACE]: [200, station('st-1')] });
    await ionValue(f.field('products'), ['p-burger']);
    await ionValue(f.field('name'), 'Plancha', 'ionInput');
    await click(f.field('submit'));
    expect(f.posted().map((call) => call.path)).toEqual(['/api/kitchen/stations/update', REPLACE]);
  });

  it('a new station is created, then gets what was ticked', async () => {
    const f = await form(null, { ...ITS, '/api/kitchen/stations': [201, station('st-9', { name: 'Bar' })], [REPLACE]: [200, station('st-9')] });
    expect(f.field('categories').value).toEqual([]);
    await addBarWithDrinks(f);
    expect(f.posted().map((call) => [call.path, call.body])).toEqual([BAR_CREATED, BAR_GETS_DRINKS]);
    expect(f.closed()).toBe(true);
    // Ionic paints the window while it leaves: still «Add station» with «Create station», never «Edit station · Bar».
    const leave = leaveOf('kitchen-station-form');
    expect([leave?.leaving.title, leave?.leaving.buttons.at(-1)]).toEqual([['Add station'], 'Create station']);
    expect(leave?.leaving).toEqual(leave?.pressed);
  });

  it('refused after creating, the window edits the new station and says it was saved but what it receives was not', async () => {
    const f = await form(null, { ...ITS, '/api/kitchen/stations': [201, station('st-9', { name: 'Bar', color: '#F97316' })], [REPLACE]: [404, GONE] });
    await addBarWithDrinks(f);
    expect(f.closed()).toBe(false);
    expect(f.inDoc('kitchen-station-form')?.getAttribute('aria-label')).toBe('Edit station · Bar');
    expect(f.field('submit').textContent?.trim()).toBe('Save');
    expect(f.inDoc('kitchen-station-form-error')?.textContent).toContain(`${SAVED_NOT_RECEIVING} ${GONE.error.message}`);
    f.answerBy({ ...ITS, [REPLACE]: [200, station('st-9')] });
    await click(f.field('submit'));
    expect(f.posted().map((call) => [call.path, call.body])).toEqual([BAR_CREATED, BAR_GETS_DRINKS, BAR_GETS_DRINKS]);
    expect(f.closed()).toBe(true);
  });

  it('refused after editing, it says the station was saved and starts again from the station as saved', async () => {
    const f = await form(station('st-1', { name: 'Grill' }), { ...ITS, '/api/kitchen/stations/update': [200, station('st-1', { name: 'Plancha' })], [REPLACE]: [404, GONE] });
    await ionValue(f.field('name'), 'Plancha', 'ionInput');
    await ionValue(f.field('categories'), ['c-mains', 'c-drinks']);
    await click(f.field('submit'));
    expect(f.inDoc('kitchen-station-form-error')?.textContent).toContain(SAVED_NOT_RECEIVING);
    expect(f.inDoc('kitchen-station-form')?.getAttribute('aria-label')).toBe('Edit station · Plancha');
    const overlay = f.inDoc('kitchen-station-form')!;
    expect(unsavedChangesIn(overlay), 'what it receives is still unsaved').toBeDefined();
    await ionValue(f.field('categories'), ['c-mains']);
    expect(unsavedChangesIn(overlay), 'the new name is saved: nothing is left to lose').toBeUndefined();
  });

  it('a station switched off in the window takes nothing new: refused there, before saving anything', async () => {
    const f = await form(station('st-1', { name: 'Grill' }), ITS);
    await ionChecked(f.field('is_active'), false);
    await ionValue(f.field('categories'), ['c-mains', 'c-drinks']);
    await click(f.field('submit'));
    expect(f.posted()).toEqual([]);
    expect(f.inDoc('kitchen-station-form-error')?.textContent).toContain(INACTIVE_TEXT);
    expect([f.field('categories').disabled, f.field('products').disabled, f.closed()]).toEqual([false, false, false]);
  });

  it('a station already switched off may still give away what it receives', async () => {
    const f = await form(station('st-1', { name: 'Grill', is_active: false }), { ...ITS, [REPLACE]: [200, station('st-1')] });
    await ionValue(f.field('categories'), []);
    await click(f.field('submit'));
    expect(f.posted().map((call) => [call.path, call.body])).toEqual([[REPLACE, { station_id: 'st-1', category_ids: [], product_ids: [] }]]);
    expect(f.closed()).toBe(true);
  });

  it('a change of what it receives asks before closing; restored, it closes again', async () => {
    const f = await form(station('st-1', { name: 'Grill' }), ITS);
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => f.inDoc('kitchen-station-form'),
      change: () => ionValue(f.field('categories'), []),
      restore: () => ionValue(f.field('categories'), ['c-mains']),
    });
  });
});
