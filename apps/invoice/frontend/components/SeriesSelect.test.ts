// The «Series» of a manual invoice (INVOICE-F03): every series that issues invoices (F1) or tickets (F2), once,
// as its latest year has it, by code and name, followed live; the default one of the year to begin with, else
// FACT. FACT and TICKET without any row yet too (the server opens a series' new year on first use). It tells
// the form the type of the chosen series (an invoice needs the whole recipient; a ticket does not).
import { describe, expect, it } from 'vitest';

import { flush, ionValue, mountInvoice } from '../__tests__/mount-invoice';
import { series } from '../__tests__/series';
import type { SeriesOut } from '../../../../frontend/generated/operation-types/invoice';
import SeriesSelect from './SeriesSelect.vue';

const OP = 'invoice.series.list';
const prop = (el: Element | null, name: string): unknown => (el as unknown as Record<string, unknown>)[name];

const page = (rows: SeriesOut[]) => ({ rows, total: rows.length, limit: 100, offset: 0 });

async function setup(modelValue = '', locale: 'en' | 'es' = 'en', more: Record<string, unknown> = {}) {
  const m = await mountInvoice(SeriesSelect, { props: { modelValue, ...more }, locale });
  await m.live();
  const emitted = (name: string) => (m.wrapper.emitted(name) ?? []).map(([value]) => value);
  const options = () => [...m.find('invoice-create-series').element.querySelectorAll('ion-select-option')].map((o) => [prop(o, 'value'), o.textContent?.trim()]);
  return { ...m, emitted, options };
}

describe('SeriesSelect', () => {
  it('follows the series, active or not, the latest year first, up to a hundred', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ sort: 'year', dir: 'desc', limit: 100, offset: 0 }]);
    expect(prop(s.find('invoice-create-series').element, 'label')).toBe('Series');
  });

  it('offers each invoice and ticket series once, as its latest year has it, and starts on the year’s default one', async () => {
    const s = await setup();
    await s.result(OP, page([
      series('FACT', { year: 2027, display_name: 'Invoices' }),
      series('WEB', { year: 2027, is_default: true, display_name: 'Web shop' }),
      series('TICKET', { year: 2027, invoice_type: 'F2', display_name: 'POS tickets' }),
      series('RECT', { year: 2027, invoice_type: 'R1' }),
      series('FACT', { year: 2026, display_name: 'Last year’s invoices' }),
      series('OLD', { year: 2026, is_default: true, display_name: 'Old shop' }),
    ]));
    expect(s.options()).toEqual([
      ['FACT', 'FACT — Invoices (F1)'],
      ['WEB', 'WEB — Web shop (F1)'],
      ['TICKET', 'TICKET — POS tickets (F2)'],
      ['OLD', 'OLD — Old shop (F1)'],
    ]);
    expect(s.emitted('update:modelValue').at(-1)).toBe('WEB');
    expect(s.emitted('update:invoiceType').at(-1)).toBe('F1');
  });

  it('keeps offering, and starting on, last year’s default series once another series has opened the new year', async () => {
    // A till's first ticket of the year opens TICKET before anyone invoices in DEV, whose own new year the server opens
    // on its first invoice, as last year's.
    const s = await setup();
    await s.result(OP, page([
      series('FACT', { year: 2027 }),
      series('DEV', { year: 2026, is_default: true }),
    ]));
    expect(s.options().map(([value]) => value)).toContain('DEV');
    expect(s.emitted('update:modelValue').at(-1)).toBe('DEV');
  });

  it('starts on FACT when the default series of last year is no longer it in the new one', async () => {
    const s = await setup();
    await s.result(OP, page([
      series('DEV', { year: 2027 }),
      series('FACT', { year: 2027 }),
      series('DEV', { year: 2026, is_default: true }),
    ]));
    expect(s.emitted('update:modelValue').at(-1)).toBe('FACT');
  });

  it('does not go back to the default series of an older year when the last one is no longer it', async () => {
    const s = await setup();
    await s.result(OP, page([
      series('WEB', { year: 2027 }),
      series('FACT', { year: 2027 }),
      series('WEB', { year: 2026, is_default: true }),
      series('DEV', { year: 2025, is_default: true }),
    ]));
    expect(s.emitted('update:modelValue').at(-1)).toBe('FACT');
  });

  it('does not offer a series deactivated in its latest year, though an earlier year was active', async () => {
    // A series' new year is born as active as the last one: FACT, deactivated last year, would be refused too.
    const s = await setup();
    await s.result(OP, page([
      series('DEV', { year: 2027, is_active: false }),
      series('TICKET', { year: 2027, invoice_type: 'F2' }),
      series('DEV', { year: 2026 }),
      series('FACT', { year: 2026, is_active: false }),
    ]));
    expect(s.options().map(([value]) => value)).toEqual(['TICKET']);
    expect(s.emitted('update:modelValue').at(-1)).toBe('TICKET');
  });

  it('without a default it starts on FACT; without any series it offers FACT and TICKET', async () => {
    const s = await setup();
    await s.result(OP, page([series('TICKET', { invoice_type: 'F2' }), series('FACT')]));
    expect(s.emitted('update:modelValue').at(-1)).toBe('FACT');
    const empty = await setup();
    await empty.result(OP, page([]));
    expect(empty.options().map(([value]) => value)).toEqual(['FACT', 'TICKET']);
    expect(empty.emitted('update:modelValue').at(-1)).toBe('FACT');
  });

  it('always offers the factory FACT and TICKET the year does not have yet, and starts on FACT', async () => {
    // A till that already numbered tickets this year has no FACT yet: an invoice by hand is still possible
    // (the server opens FACT on first use), and it is where the form starts.
    const s = await setup();
    await s.result(OP, page([series('TICKET', { invoice_type: 'F2', display_name: 'POS tickets' }), series('RECT', { invoice_type: 'R1' })]));
    expect(s.options()).toEqual([
      ['TICKET', 'TICKET — POS tickets (F2)'],
      ['FACT', 'FACT — Invoice (F1)'],
    ]);
    expect(s.emitted('update:modelValue').at(-1)).toBe('FACT');
    expect(s.emitted('update:invoiceType').at(-1)).toBe('F1');
  });

  it('picking one says its type', async () => {
    const s = await setup('FACT');
    await s.result(OP, page([series('FACT'), series('TICKET', { invoice_type: 'F2' })]));
    await ionValue(s.find('invoice-create-series').element, 'TICKET');
    expect(s.emitted('update:modelValue').at(-1)).toBe('TICKET');
    await s.wrapper.setProps({ modelValue: 'TICKET' });
    await flush();
    expect(s.emitted('update:invoiceType').at(-1)).toBe('F2');
  });

  it('says under itself what the server refused of the series', async () => {
    const s = await setup('FACT', 'en', { errorText: 'The series is not active.' });
    const select = s.find('invoice-create-series');
    expect([prop(select.element, 'errorText'), select.classes('ion-invalid'), select.classes('ion-touched')]).toEqual(['The series is not active.', true, true]);
    expect((await setup('FACT')).find('invoice-create-series').classes('ion-invalid')).toBe(false);
  });
});
