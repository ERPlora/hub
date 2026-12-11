import { describe, expect, it } from 'vitest';

import { mountInvoice } from '../__tests__/mount-invoice';
import { plain } from '../lib/format';
import SheetFoot from './SheetFoot.vue';

describe('SheetFoot', () => {
  it('keeps the total and the sheet’s one button at hand', async () => {
    const m = await mountInvoice(SheetFoot, { props: { total: '€121.00', label: 'Issue invoice', testid: 'invoice-sheet', button: 'invoice-sheet-issue' } });
    expect(plain(m.find('invoice-sheet-foot-total').text())).toBe('€121.00');
    expect(plain(m.find('invoice-sheet-issue').text())).toBe('Issue invoice');
    await m.find('invoice-sheet-issue').trigger('click');
    expect(m.wrapper.emitted('press')).toHaveLength(1);
  });

  it('is the page’s bottom bar, which the shell’s notices come up above instead of covering its button', async () => {
    const m = await mountInvoice(SheetFoot, { props: { total: '€0.00', label: 'Save', testid: 'quote-sheet', button: 'quote-sheet-save' } });
    const bar = m.find('quote-sheet-foot-total').element.closest('ion-footer');
    expect(bar).not.toBeNull();
    expect(bar?.contains(m.find('quote-sheet-save').element)).toBe(true);
  });

  it('its button waits while it is disabled', async () => {
    const m = await mountInvoice(SheetFoot, { props: { total: '€0.00', label: 'Save', testid: 'quote-sheet', button: 'quote-sheet-save', disabled: true } });
    expect((m.find('quote-sheet-save').element as HTMLElement & { disabled: boolean }).disabled).toBe(true);
  });
});
