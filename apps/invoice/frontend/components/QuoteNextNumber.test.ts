// «Next number» of «Quote numbering» (INVOICE-F32): the number the next quote would carry with the prefix and the
// format typed, as the server writes it (`invoice.quote_numbering.preview`, live) without using it; the saved one until
// the server answers.
import { describe, expect, it } from 'vitest';

import { mountInvoice } from '../__tests__/mount-invoice';
import QuoteNextNumber from './QuoteNextNumber.vue';

const OP = 'invoice.quote_numbering.preview';
const SAVED = 'PRE-2026-000004';

async function setup(typed: { prefix?: string; format?: string } = {}, locale: 'en' | 'es' = 'en') {
  const props = { saved: SAVED, prefix: ' OF ', format: ' {prefix}/{year}/{seq:04d} ', ...typed };
  const m = await mountInvoice(QuoteNextNumber, { props, locale });
  await m.live();
  return { ...m, line: () => m.find('quote-numbering-next').text() };
}

describe('QuoteNextNumber', () => {
  it('asks the server for what is typed, as saving sends it, and says the saved number until it answers', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ prefix: 'OF', format: '{prefix}/{year}/{seq:04d}' }]);
    expect(s.line()).toBe('Next number: PRE-2026-000004');
    await s.result(OP, { year: 2026, prefix: 'OF', format: '{prefix}/{year}/{seq:04d}', next_number: 'OF/2026/0004' });
    expect(s.line()).toBe('Next number: OF/2026/0004');
  });

  it('speaks Spanish', async () => {
    const s = await setup({}, 'es');
    await s.result(OP, { year: 2026, prefix: 'OF', format: '', next_number: 'OF-2026-000004' });
    expect(s.line()).toBe('Siguiente número: OF-2026-000004');
  });
});
