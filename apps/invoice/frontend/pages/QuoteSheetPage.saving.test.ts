import { describe } from 'vitest';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { itReleasesOnLeave } from '../../../../base/frontend/__tests__/page-view';
import { itKeepsWhatIsTypedWhileSaving } from '../../../../base/frontend/__tests__/typed-while-saving';
import { business, click, mountInvoice, OWNER } from '../__tests__/mount-invoice';
import { QUOTE } from '../__tests__/quote';
import QuoteSheetPage from './QuoteSheetPage.vue';

const MAKER = withMenu('invoice', { ...OWNER, permissions: [...OWNER.permissions, 'invoice.view_quote', 'invoice.add_quote'] });
const DRAFT = { ...QUOTE, status: 'draft', customer_id: null };

/** The sheet of the draft `q1`, read, with who it is addressed to. */
async function open() {
  const s = await mountInvoice(QuoteSheetPage, { path: '/invoice/quotes/q1', props: { id: 'q1' }, session: MAKER });
  await s.live();
  await s.result('base.business.get', business());
  await s.result('invoice.quote.line_defaults', { tax_rate: '21.00' });
  await s.result('invoice.quote.get', DRAFT);
  return { ...s, shown: () => (s.find('sheet-contact').element as HTMLInputElement).value };
}

describe('QuoteSheetPage: what is typed and not saved', () => {
  itReleasesOnLeave(async () => {
    const s = await open();
    return { ...s, change: () => s.find('sheet-contact').setValue('Coral') };
  }, 'a quote whose changes were discarded on the way out opens again as saved');

  itKeepsWhatIsTypedWhileSaving(async () => {
    const s = await open();
    await s.find('sheet-contact').setValue('Coral');
    const saved = { ...DRAFT, customer_contact: 'Coral' };
    return {
      ...s,
      answer: saved,
      save: () => click(s.find('quote-sheet-save').element),
      type: () => s.find('sheet-contact').setValue('Coral Verde'),
      live: () => s.result('invoice.quote.get', saved),
      typed: 'Coral Verde',
    };
  });
});
