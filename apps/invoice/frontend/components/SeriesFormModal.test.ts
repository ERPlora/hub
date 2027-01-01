// «New numbering series» and «Edit series <code>» (INVOICE-F12, F13; the old panel of the Series table):
// Code, Name, Invoice type, Year, Prefix, Number format, Next number, Active and Default series, with the
// hints of the old screen. Editing, code, type and year are locked, and once the series numbered a document
// so are prefix, format and next number (it says why); the next number it will hand out is the server's.
// Saving runs `invoice.series.create` or `invoice.series.update` (only what changed), says so and closes; a
// refusal stays in the window, under its field when it is one.
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { itLiftsAReasonAboutBoth } from '../../../../base/frontend/__tests__/same-words-refusal';
import { click, flush, ionValue, mountInvoice } from '../__tests__/mount-invoice';
import type { SeriesOut } from '../../../../frontend/generated/operation-types/invoice';
import SeriesFormModal from './SeriesFormModal.vue';

const prop = (el: Element | null, name: string): unknown => (el as unknown as Record<string, unknown>)[name];

/** An ion-toggle changed, as Ionic says it (`ionChange` with `checked`). */
async function toggle(el: Element | null, checked: boolean): Promise<void> {
  if (!el) throw new Error('no toggle');
  (el as HTMLElement & { checked?: boolean }).checked = checked;
  el.dispatchEvent(new CustomEvent('ionChange', { detail: { checked }, bubbles: true }));
  await flush();
}

const SERIES: SeriesOut = {
  id: 's1',
  code: 'FACT',
  name: 'Invoices',
  display_name: 'Invoices',
  invoice_type: 'F1',
  year: 2026,
  prefix: 'FACT',
  format: '',
  current_number: 0,
  next_number: 'FACT-2026-000001',
  format_locked: false,
  is_active: true,
  is_default: false,
};

async function setup(series: SeriesOut | null = null, locale: 'en' | 'es' = 'en') {
  const m = await mountInvoice(SeriesFormModal, { props: { open: true, series, year: 2026 }, locale });
  const field = (key: string) => m.inDoc(`invoice-series-${key}`);
  const submit = () => click(m.inDoc('invoice-series-form-submit'));
  return { ...m, field, submit };
}

type Mounted = Awaited<ReturnType<typeof setup>>;
const helpers = (s: Mounted) =>
  Object.fromEntries(['code', 'prefix', 'next-number'].map((key) => [key, prop(s.field(key), 'helperText') || '']));
/** The texts written between the fields, tied to none of them. */
const looseParagraphs = (s: Mounted) =>
  [...(s.inDoc('invoice-series-form')?.querySelectorAll('.invoice-series-form > p') ?? [])].map((p) => p.textContent?.trim());

describe('SeriesFormModal: creating', () => {
  it('is «New numbering series» with the fields and hints of the old panel, this year and number 1', async () => {
    const s = await setup();
    expect(s.inDoc('invoice-series-form')?.getAttribute('aria-label')).toBe('New numbering series');
    expect(['code', 'name', 'type', 'year', 'prefix', 'format', 'next-number'].map((key) => prop(s.field(key), 'label'))).toEqual([
      'Code',
      'Name',
      'Invoice type',
      'Year',
      'Prefix',
      'Number format',
      'Next number',
    ]);
    expect([prop(s.field('type'), 'value'), prop(s.field('year'), 'value'), prop(s.field('next-number'), 'value')]).toEqual(['F1', '2026', '1']);
    expect([prop(s.field('format'), 'value'), s.field('format-other')]).toEqual(['', null]);
    expect(prop(s.field('type'), 'helperText') || 'no helper text').toBe('no helper text');
    expect(s.inDoc('invoice-series-form-submit')?.textContent?.trim()).toBe('Create series');
  });

  it('explains the code and the prefix under their own fields, and nothing loose under the next number', async () => {
    const s = await setup();
    expect(helpers(s)).toEqual({
      code: 'Internal identifier of the series (it cannot change once created). Sales number in TICKET, FACT and RECT.',
      prefix: 'Text before the number (for example FAC → FAC-2026-000001); empty takes the code.',
      'next-number': '',
    });
    expect(looseParagraphs(s)).toEqual([]);
  });

  it('creates it with what was typed, says so and closes', async () => {
    const s = await setup();
    await ionValue(s.field('code'), 'shop', 'ionInput');
    await ionValue(s.field('name'), 'Shop', 'ionInput');
    await ionValue(s.field('type'), 'F2');
    await ionValue(s.field('format'), 'other');
    await ionValue(s.field('format-other'), 'S{seq:04d}', 'ionInput');
    await ionValue(s.field('next-number'), '120', 'ionInput');
    await toggle(s.field('default'), true);
    s.answer(201, { ...SERIES, code: 'SHOP' });
    await s.submit();
    expect(s.sent()).toEqual([
      {
        method: 'POST',
        path: '/api/invoice/series',
        query: {},
        body: { code: 'shop', name: 'Shop', invoice_type: 'F2', year: 2026, prefix: '', format: 'S{seq:04d}', next_number: 120, is_active: true, is_default: true },
      },
    ]);
    expect(toastSuccess).toHaveBeenCalledWith('Series SHOP created');
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('a year or a next number typed with a comma («2026,5», «120,5») is sent as typed, for the server to refuse under it, never as 2026 or 120', async () => {
    const s = await setup();
    await ionValue(s.field('code'), 'shop', 'ionInput');
    await ionValue(s.field('name'), 'Shop', 'ionInput');
    await ionValue(s.field('year'), '2026,5', 'ionInput');
    await ionValue(s.field('next-number'), '120,5', 'ionInput');
    s.answer(422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { next_number: 'Enter a whole number.' } } });
    await s.submit();
    expect(s.sent().at(-1)?.body).toMatchObject({ year: '2026,5', next_number: '120,5' });
    expect([prop(s.field('year'), 'type'), prop(s.field('next-number'), 'inputmode')]).toEqual(['text', 'numeric']);
  });

  it('the number formats are said with the prefix, the code while there is no prefix, and the year', async () => {
    const s = await setup();
    const option = (index: number) => s.field('format')?.querySelectorAll('ion-select-option')[index]?.textContent?.trim();
    await ionValue(s.field('code'), 'shop', 'ionInput');
    expect(option(0)).toBe('SHOP-2026-000001 (default)');
    await ionValue(s.field('prefix'), 'TDA', 'ionInput');
    await ionValue(s.field('year'), '2027', 'ionInput');
    expect(option(1)).toBe('TDA-2027-0001');
  });

  it('creates it with a format chosen from the list', async () => {
    const s = await setup();
    await ionValue(s.field('code'), 'FACT', 'ionInput');
    await ionValue(s.field('format'), '{prefix}/{year}/{seq:04d}');
    s.answer(201, SERIES);
    await s.submit();
    expect(s.sent()[0]?.body).toMatchObject({ code: 'FACT', prefix: '', format: '{prefix}/{year}/{seq:04d}' });
  });

  it('a refusal stays in the window, under its field', async () => {
    const s = await setup();
    await ionValue(s.field('code'), 'FACT', 'ionInput');
    s.answer(409, { error: { code: 'invoice.series_exists', message: 'There is already a series with that code that year.', fields: { code: 'There is already a series with that code that year.' } } });
    await s.submit();
    expect(prop(s.field('code'), 'errorText')).toBe('There is already a series with that code that year.');
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
  });

  it('a refused format is said under the list it was chosen from', async () => {
    const s = await setup();
    await ionValue(s.field('code'), 'FACT', 'ionInput');
    s.answer(422, { error: { code: 'validation_error', message: 'Check the highlighted details.', fields: { format: 'The numbers would not fit.' } } });
    await s.submit();
    expect([prop(s.field('format'), 'errorText'), prop(s.field('format'), 'name')]).toEqual(['The numbers would not fit.', 'format']);
  });

  it('a refused type is marked under its field, not only said on top (hub#461)', async () => {
    const s = await setup();
    await ionValue(s.field('code'), 'FACT', 'ionInput');
    s.answer(422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { invoice_type: 'Choose a type.' } } });
    await s.submit();
    expect(prop(s.field('type'), 'errorText')).toBe('Choose a type.');
    expect(s.field('type')?.classList.contains('ion-invalid')).toBe(true);
  });

  // A code is taken in a year, and the numbers of two series meet by their prefix, format and year.
  itLiftsAReasonAboutBoth([['code', 'year'], ['prefix', 'code'], ['prefix', 'format'], ['format', 'year']], async (locale, refusal) => {
    const s = await setup(null, locale);
    await ionValue(s.field('code'), 'FACT', 'ionInput');
    s.answer(422, refusal);
    return { field: s.field, send: s.submit, settle: flush };
  });

  describe('what the person corrects stops being said; the next refusal says it again (hub#461)', () => {
    const REFUSED = {
      error: {
        code: 'invalid_payload',
        message: 'Check the highlighted details.',
        fields: { code: 'Use letters and digits only.', next_number: 'Write a whole number.' },
      },
    };

    /** «New numbering series» with a code typed, refused with its next number. */
    async function refused() {
      const s = await setup();
      await ionValue(s.field('code'), 'FACT', 'ionInput');
      s.answer(422, REFUSED);
      await s.submit();
      return s;
    }

    /** A person types: the native `input` bubbles out of the field, then Ionic's own event carries the value. */
    async function type(s: Awaited<ReturnType<typeof setup>>, key: string, value: string) {
      s.field(key)?.dispatchEvent(new Event('input', { bubbles: true }));
      await ionValue(s.field(key), value, 'ionInput');
    }

    const red = (s: Awaited<ReturnType<typeof setup>>, key: string) => !!s.field(key)?.classList.contains('ion-invalid');

    it('the corrected code loses its message, its red and the notice; the next refusal brings them back', async () => {
      const s = await refused();
      expect([prop(s.field('code'), 'errorText'), prop(s.field('next-number'), 'errorText')]).toEqual([
        'Use letters and digits only.',
        'Write a whole number.',
      ]);

      await type(s, 'code', 'FACTB');
      expect(prop(s.field('code'), 'errorText')).toBeFalsy();
      expect(red(s, 'code')).toBe(false);
      expect(prop(s.field('next-number'), 'errorText')).toBe('Write a whole number.');
      expect(s.inDoc('invoice-series-form-error')).toBeNull();

      s.answer(422, REFUSED);
      await s.submit();
      expect(s.inDoc('invoice-series-form-error')?.textContent).toContain('Check the highlighted details.');
      expect(prop(s.field('code'), 'errorText')).toBe('Use letters and digits only.');
    });

    it('the corrected next number loses its message and its red; the code keeps both', async () => {
      const s = await refused();
      expect(red(s, 'next-number')).toBe(true);

      await type(s, 'next-number', '7');
      expect(prop(s.field('next-number'), 'errorText')).toBeFalsy();
      expect(red(s, 'next-number')).toBe(false);
      expect(prop(s.field('code'), 'errorText')).toBe('Use letters and digits only.');
      expect(red(s, 'code')).toBe(true);
    });

    it('year and next number refused with the same words: the corrected year alone loses them (hub#888)', async () => {
      const s = await setup();
      await ionValue(s.field('code'), 'FACT', 'ionInput');
      await ionValue(s.field('year'), '', 'ionInput');
      await ionValue(s.field('next-number'), '', 'ionInput');
      s.answer(422, {
        error: {
          code: 'invalid_payload',
          message: 'Check the highlighted details.',
          fields: { year: 'Enter a whole number.', next_number: 'Enter a whole number.' },
        },
      });
      await s.submit();
      expect([red(s, 'year'), red(s, 'next-number')]).toEqual([true, true]);

      await type(s, 'year', '2026');
      expect(prop(s.field('year'), 'errorText')).toBeFalsy();
      expect(red(s, 'year')).toBe(false);
      expect(prop(s.field('next-number'), 'errorText')).toBe('Enter a whole number.');
      expect(red(s, 'next-number')).toBe(true);
    });
  });
});

describe('SeriesFormModal: editing', () => {
  it('is «Edit series <code>» with code, type and year locked and the next number the server will hand out', async () => {
    const s = await setup(SERIES);
    expect(s.inDoc('invoice-series-form')?.getAttribute('aria-label')).toBe('Edit series FACT');
    expect(['code', 'type', 'year'].map((key) => prop(s.field(key), 'disabled'))).toEqual([true, true, true]);
    // Locked, they say why: under the type, between the code and the year.
    expect(prop(s.field('type'), 'helperText')).toBe('The code, the type and the year do not change once the series is created.');
    expect(prop(s.field('format'), 'disabled')).toBe(false);
    expect(s.inDoc('invoice-series-preview')?.textContent).toContain('FACT-2026-000001');
    expect(s.inDoc('invoice-series-form-submit')?.textContent?.trim()).toBe('Save');
  });

  it('explains only the prefix, under its field, and keeps the next number as the last text', async () => {
    const s = await setup(SERIES, 'es');
    expect(helpers(s)).toEqual({
      code: '',
      prefix: 'Texto antepuesto al número (ej. FAC → FAC-2026-000001); vacío toma el código.',
      'next-number': '',
    });
    expect(looseParagraphs(s)).toEqual(['Siguiente número: FACT-2026-000001']);
  });

  it('«Next number» follows the next number and the format typed, as the server writes it without using it', async () => {
    const evt: SeriesOut = { ...SERIES, code: 'EVT', prefix: 'EV', format: '{prefix}/{year}/{seq:04d}', current_number: 119, next_number: 'EV/2026/0120' };
    const s = await setup(evt);
    await s.live();
    const line = () => s.inDoc('invoice-series-preview')?.textContent?.trim();
    expect(line()).toBe('Next number: EV/2026/0120');
    await ionValue(s.field('next-number'), '125', 'ionInput');
    await ionValue(s.field('format'), '{prefix}-{year}-{seq:04d}');
    expect(s.params('invoice.series.preview')).toEqual([{ series_id: 's1', prefix: 'EV', format: '{prefix}-{year}-{seq:04d}', next_number: 125 }]);
    await s.reopen();
    await s.result('invoice.series.preview', { series_id: 's1', code: 'EVT', year: 2026, next_sequence: 125, next_number: 'EV-2026-0125', format_locked: false });
    expect(line()).toBe('Next number: EV-2026-0125');
  });

  it('a new series asks the server for no next number: it has none until it is created', async () => {
    const s = await setup();
    expect([s.params('invoice.series.preview'), s.inDoc('invoice-series-preview')]).toEqual([[], null]);
  });

  it('once it numbered a document, prefix, format and next number are locked and it says why', async () => {
    const s = await setup({ ...SERIES, current_number: 3, format_locked: true, next_number: 'FACT-2026-000004' });
    expect(['prefix', 'format', 'next-number'].map((key) => prop(s.field(key), 'disabled'))).toEqual([true, true, true]);
    expect(s.inDoc('invoice-series-format-locked')?.textContent).toContain('the number is part of the VeriFactu chain');
  });

  it('saves only what changed, says so and closes', async () => {
    const s = await setup(SERIES);
    await ionValue(s.field('name'), 'Main', 'ionInput');
    await toggle(s.field('active'), false);
    s.answer(200, { ...SERIES, name: 'Main' });
    await s.submit();
    expect(s.sent()[0]).toEqual({ method: 'POST', path: '/api/invoice/series/update', query: {}, body: { series_id: 's1', name: 'Main', is_active: false } });
    expect(toastSuccess).toHaveBeenCalledWith('Series FACT saved');
  });

  it('a saved format of the list comes chosen, and choosing another saves only the format', async () => {
    const s = await setup({ ...SERIES, format: '{prefix}-{year}-{seq:04d}' });
    expect(prop(s.field('format'), 'value')).toBe('{prefix}-{year}-{seq:04d}');
    await ionValue(s.field('format'), '{prefix}{year}{seq:04d}');
    s.answer(200, SERIES);
    await s.submit();
    expect(s.sent()[0]?.body).toEqual({ series_id: 's1', format: '{prefix}{year}{seq:04d}' });
  });

  it('a saved format out of the list comes under «Other format», written out', async () => {
    const s = await setup({ ...SERIES, format: 'VFT{year}-A-{seq:04d}', format_locked: true });
    expect([prop(s.field('format'), 'value'), prop(s.field('format-other'), 'value')]).toEqual(['other', 'VFT{year}-A-{seq:04d}']);
    expect([prop(s.field('format'), 'disabled'), prop(s.field('format-other'), 'disabled')]).toEqual([true, true]);
  });

  describe('a series created by itself keeps its English name in the row and reads in the reader’s language (hub#2709)', () => {
    const FACTORY: SeriesOut = { ...SERIES, display_name: 'Facturas' };

    it('its name reads as the list says it, not as stored', async () => {
      const s = await setup(FACTORY, 'es');
      expect(prop(s.field('name'), 'value')).toBe('Facturas');
    });

    it('saving without touching the name leaves it a series created by itself', async () => {
      const s = await setup(FACTORY, 'es');
      await toggle(s.field('active'), false);
      s.answer(200, { ...FACTORY, is_active: false });
      await s.submit();
      expect(s.sent()[0]?.body).toEqual({ series_id: 's1', is_active: false });
    });

    it('a name typed over it is saved as the business’s own', async () => {
      const s = await setup(FACTORY, 'es');
      await ionValue(s.field('name'), 'Facturas emitidas', 'ionInput');
      s.answer(200, { ...FACTORY, name: 'Facturas emitidas', display_name: 'Facturas emitidas' });
      await s.submit();
      expect(s.sent()[0]?.body).toEqual({ series_id: 's1', name: 'Facturas emitidas' });
    });
  });

  it('speaks Spanish', async () => {
    const s = await setup(SERIES, 'es');
    expect(s.inDoc('invoice-series-form')?.getAttribute('aria-label')).toBe('Editar serie FACT');
    expect(prop(s.field('format'), 'label')).toBe('Formato del número');
    expect(s.inDoc('invoice-series-form-submit')?.textContent?.trim()).toBe('Guardar');
  });
});

describe('SeriesFormModal: Android Back with unsaved changes (hub#1020, BASE-F05)', () => {
  it('creating: as opened closes; a change asks; restored as opened closes again', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('invoice-series-form'),
      change: () => ionValue(s.field('code'), 'SHOP', 'ionInput'),
      restore: () => ionValue(s.field('code'), '', 'ionInput'),
    });
  });

  it('editing: the series as loaded closes; a change asks; restored as loaded closes again', async () => {
    const s = await setup(SERIES);
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('invoice-series-form'),
      change: () => ionValue(s.field('name'), 'Counter sales', 'ionInput'),
      restore: () => ionValue(s.field('name'), SERIES.name, 'ionInput'),
    });
  });
});
