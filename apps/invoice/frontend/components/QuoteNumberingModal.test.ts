// «Quote numbering» (INVOICE-F32): the prefix and the format of this year's quote numbers, as the server keeps them
// (`invoice.quote_numbering.get`, live), the number the next quote will carry, and Save, which changes them for the
// quotes made from now on; a refusal stays in the window under its field.
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { click, ionValue, mountInvoice } from '../__tests__/mount-invoice';
import QuoteNumberingModal from './QuoteNumberingModal.vue';

const OP = 'invoice.quote_numbering.get';
const NUMBERING = { year: 2026, prefix: 'PRE', format: '', next_number: 'PRE-2026-000004' };

async function setup(locale: 'en' | 'es' = 'en') {
  const m = await mountInvoice(QuoteNumberingModal, { props: { open: true }, locale });
  await m.live();
  await m.result(OP, NUMBERING);
  const field = (id: string) => m.inDoc(`quote-numbering-${id}`) as HTMLElement & { value?: string; label?: string; errorText?: string; helperText?: string };
  const submit = () => m.inDoc('quote-numbering-submit') as HTMLElement & { disabled: boolean };
  return { ...m, field, submit };
}

describe('QuoteNumberingModal', () => {
  it('shows this year’s prefix and format and the number of the next quote', async () => {
    const s = await setup();
    expect(s.inDoc('quote-numbering')?.getAttribute('aria-label')).toBe('Quote numbering');
    expect([s.field('prefix').value, s.field('format').value]).toEqual(['PRE', '']);
    expect([s.field('prefix').label, s.field('format').label]).toEqual(['Prefix', 'Number format']);
    expect(s.field('format').helperText).toContain('Leave it empty for PREFIX-YYYY-NNNNNN.');
    expect(s.find('quote-numbering-next').text()).toBe('Next number: PRE-2026-000004');
  });

  it('says it in Spanish', async () => {
    const s = await setup('es');
    expect(s.inDoc('quote-numbering')?.getAttribute('aria-label')).toBe('Numeración de presupuestos');
    expect(s.find('quote-numbering-next').text()).toBe('Siguiente número: PRE-2026-000004');
  });

  it('keeps Save grey until something changes, then saves the prefix and the format and says so', async () => {
    const s = await setup();
    expect(s.submit().disabled).toBe(true);
    await ionValue(s.field('prefix'), ' OF ', 'ionInput');
    expect(s.submit().disabled).toBe(false);
    s.answer(200, { ...NUMBERING, prefix: 'OF', next_number: 'OF-2026-000004' });
    await click(s.submit());
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/invoice/quote_numbering', query: {}, body: { prefix: 'OF', format: '' } }]);
    expect(toastSuccess).toHaveBeenCalledWith('Quote numbering saved: the next quote will be OF-2026-000004');
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('a refusal stays in the window under its field', async () => {
    const s = await setup();
    await ionValue(s.field('format'), 'PRE-{seq}', 'ionInput');
    const refusal = 'The format needs the year and a sequence.';
    s.answer(422, { error: { code: 'validation_error', message: refusal, fields: { format: refusal } } });
    await click(s.submit());
    expect(s.field('format').errorText).toBe(refusal);
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
  });
});

describe('QuoteNumberingModal: unsaved changes ask before closing (BASE-F05)', () => {
  it('as opened closes; a prefix written asks; written back as it was closes again', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('quote-numbering'),
      change: () => ionValue(s.field('prefix'), 'OF', 'ionInput'),
      restore: () => ionValue(s.field('prefix'), 'PRE', 'ionInput'),
    });
  });
});

