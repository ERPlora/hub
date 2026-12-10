// A station's dialog (WORKBOOK «Pantallas · Estaciones»; KITCHEN-F01, F02): Name («e.g. Grill»), Colour,
// Destination (screen and paper, screen only, paper only), Printer function (Kitchen, Bar), Printer (the printer of
// its function, or one of the business's printers, `kitchen.station.printers`) and Active; «Create station» or,
// editing, «Save» with only what changed. A refusal (a name taken) shows in the dialog.
import { describe, expect, it } from 'vitest';

import { itTellsTheCorrectedFieldApart } from '../../../../base/frontend/__tests__/same-words-refusal';
import { station } from '../__tests__/kitchen';
import { click, ionChecked, ionValue, mountKitchen, settle } from '../__tests__/mount-kitchen';
import type { StationOut } from '../operations/stations';
import StationFormModal from './StationFormModal.vue';

type Control = HTMLElement & { label?: string; value?: unknown; checked?: boolean; disabled?: boolean; placeholder?: string; errorText?: string };

const PRINTERS = '/api/kitchen/stations/printers';
/** The business's printers, as Kitchen reads them from Printing. */
const ITS_PRINTERS: Record<string, [number, unknown]> = { [PRINTERS]: [200, { names: ['Barra', 'Cocina 2'] }] };

async function form(current: StationOut | null, answers: Record<string, [number, unknown]> = ITS_PRINTERS, locale: 'en' | 'es' = 'en') {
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
    expect(f.field('submit').disabled).toBe(true);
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

  it('offers the printer of its function and the business\'s printers, read from Printing as it opens', async () => {
    const f = await form(null);
    expect(f.sent()[0]).toMatchObject({ method: 'GET', path: PRINTERS });
    expect(f.field('printer_name').label).toBe('Printer');
    expect(f.field('printer_name').value).toBe('');
    expect(f.options('printer_name')).toEqual(['Printer of its function', 'Barra', 'Cocina 2']);
  });

  it('a printer the business no longer has stays chosen and says so', async () => {
    const f = await form(station('st-1', { printer_name: 'Kitchen' }));
    expect(f.field('printer_name').value).toBe('Kitchen');
    expect(f.options('printer_name')).toEqual(['Printer of its function', 'Barra', 'Cocina 2', 'Kitchen (not in Printing)']);
  });

  it('without printers to choose it says where to add one', async () => {
    const f = await form(null, { [PRINTERS]: [200, { names: [] }] });
    expect(f.options('printer_name')).toEqual(['Printer of its function']);
    expect((f.field('printer_name') as Control & { helperText?: string }).helperText).toBe('Add a printer in Printing to choose one.');
  });

  it('when the printers cannot be read it says so and still saves on the printer of its function', async () => {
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
