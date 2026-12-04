import { describe, expect, it } from 'vitest';

import { mountInvoice } from '../__tests__/mount-invoice';
import SheetLoading from './SheetLoading.vue';

describe('SheetLoading', () => {
  it('paints the shape of a sheet with grey lines, by the hook it is given', async () => {
    const m = await mountInvoice(SheetLoading, { props: { testid: 'quote-sheet-loading' } });
    const paper = m.find('quote-sheet-loading');
    expect(paper.classes()).toEqual(expect.arrayContaining(['sheet-paper', 'sheet-paper--loading']));
    expect(paper.findAll('ion-skeleton-text')).toHaveLength(8);
  });
});
