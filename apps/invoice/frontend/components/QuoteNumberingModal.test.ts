// «Quote numbering» (INVOICE-F32): the prefix and the format of this year's quote numbers, as the server keeps them
// (`invoice.quote_numbering.get`, live), the number the next quote will carry, and Save, which changes them for the
// quotes made from now on; a refusal stays in the window under its field.
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { click, errorFrame, ionValue, mountInvoice, settle } from '../__tests__/mount-invoice';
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
    expect(s.field('format').querySelector('ion-select-option')?.textContent?.trim()).toBe('PRE-2026-000001 (default)');
    expect(s.inDoc('quote-numbering-format-other')).toBeNull();
    expect(s.find('quote-numbering-next').text()).toBe('Next number: PRE-2026-000004');
  });

  it('the next number follows the prefix and the format typed, as the server writes it without using it', async () => {
    const s = await setup();
    await ionValue(s.field('prefix'), 'OF', 'ionInput');
    expect(s.params('invoice.quote_numbering.preview')).toEqual([{ prefix: 'OF', format: '' }]);
    expect(s.find('quote-numbering-next').text()).toBe('Next number: PRE-2026-000004');
    await s.reopen();
    await s.result('invoice.quote_numbering.preview', { ...NUMBERING, prefix: 'OF', next_number: 'OF-2026-000004' });
    expect(s.find('quote-numbering-next').text()).toBe('Next number: OF-2026-000004');
  });

  it('keeps its two fields and the next number one under another, a gap apart', async () => {
    const s = await setup();
    const block = s.inDoc('quote-numbering')?.querySelector('.ep-form-fields');
    const inside = block?.querySelectorAll(':scope > [data-testid]');
    expect(Array.from(inside ?? []).map((el) => el.getAttribute('data-testid'))).toEqual([
      'quote-numbering-prefix',
      'quote-numbering-format',
      'quote-numbering-next',
    ]);
    expect(block?.children).toHaveLength(3);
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

  it('saves a format chosen from the list, said with the prefix being written', async () => {
    const s = await setup();
    await ionValue(s.field('prefix'), 'OF', 'ionInput');
    expect(s.field('format').querySelectorAll('ion-select-option')[2]?.textContent?.trim()).toBe('OF/2026/0001');
    await ionValue(s.field('format'), '{prefix}/{year}/{seq:04d}');
    s.answer(200, { ...NUMBERING, prefix: 'OF', format: '{prefix}/{year}/{seq:04d}', next_number: 'OF/2026/0004' });
    await click(s.submit());
    expect(s.sent()[0]?.body).toEqual({ prefix: 'OF', format: '{prefix}/{year}/{seq:04d}' });
  });

  it('a saved format out of the list arrives under «Other format», written out', async () => {
    const m = await mountInvoice(QuoteNumberingModal, { props: { open: true } });
    await m.live();
    await m.result(OP, { ...NUMBERING, format: 'OF{year}-{seq:04d}' });
    const field = (id: string) => m.inDoc(`quote-numbering-${id}`) as HTMLElement & { value?: string };
    expect([field('format').value, field('format-other').value]).toEqual(['other', 'OF{year}-{seq:04d}']);
  });

  it('a refusal stays in the window under its field', async () => {
    const s = await setup();
    await ionValue(s.field('format'), 'other');
    await ionValue(s.field('format-other'), 'PRE-{seq}', 'ionInput');
    const refusal = 'The format needs the year and a sequence.';
    s.answer(422, { error: { code: 'validation_error', message: refusal, fields: { format: refusal } } });
    await click(s.submit());
    expect(s.field('format-other').errorText).toBe(refusal);
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
  });

  it('a numbering that could not be read is said while it is not read, whatever is typed: it is why Save stays grey', async () => {
    const m = await mountInvoice(QuoteNumberingModal, { props: { open: true } });
    await m.live();
    m.net.lastStream().push(errorFrame(m.subId(OP), 'boom'));
    await settle();
    const prefix = m.inDoc('quote-numbering-prefix') as HTMLElement;
    prefix.dispatchEvent(new Event('input', { bubbles: true }));
    await ionValue(prefix, 'OF', 'ionInput');
    expect(m.find('quote-numbering-load-error').text()).toBe('Could not read the quote numbering');
    await m.result(OP, NUMBERING);
    expect(m.find('quote-numbering-load-error').exists()).toBe(false);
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

