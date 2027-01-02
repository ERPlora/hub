// «Next number» of the edit window of a series (INVOICE-F13): the number its next document would carry with the
// prefix, the format and the next number typed, as the server writes it (`invoice.series.preview`, live) without using
// it, and the saved one until the server answers.
import { describe, expect, it } from 'vitest';

import { mountInvoice } from '../__tests__/mount-invoice';
import type { SeriesOut } from '../../../../frontend/generated/operation-types/invoice';
import SeriesNextNumber from './SeriesNextNumber.vue';

const OP = 'invoice.series.preview';
const SERIES = { id: 's1', next_number: 'EV/2026/0120' } as SeriesOut;
const PEEK = { series_id: 's1', code: 'EVT', year: 2026, next_sequence: 125, format_locked: false };

async function setup(typed: { prefix?: string; format?: string; nextNumber?: string } = {}, locale: 'en' | 'es' = 'en') {
  const props = { series: SERIES, prefix: ' EV ', format: ' {prefix}/{year}/{seq:04d} ', nextNumber: '125', ...typed };
  const m = await mountInvoice(SeriesNextNumber, { props, locale });
  await m.live();
  return { ...m, line: () => m.find('invoice-series-preview').text() };
}

describe('SeriesNextNumber', () => {
  it('asks the server for what is typed, as saving sends it, and says the saved number until it answers', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ series_id: 's1', prefix: 'EV', format: '{prefix}/{year}/{seq:04d}', next_number: 125 }]);
    expect(s.line()).toBe('Next number: EV/2026/0120');
    await s.result(OP, { ...PEEK, next_number: 'EV/2026/0125' });
    expect(s.line()).toBe('Next number: EV/2026/0125');
  });

  it('a next number typed with a comma travels as typed, for the server to refuse it', async () => {
    const s = await setup({ nextNumber: '120,5' });
    expect(s.params(OP)[0]?.next_number).toBe('120,5');
  });

  it('speaks Spanish', async () => {
    const s = await setup({}, 'es');
    await s.result(OP, { ...PEEK, next_number: 'EV/2026/0125' });
    expect(s.line()).toBe('Siguiente número: EV/2026/0125');
  });
});
