// @vitest-environment node
// The answer to a press is seen wherever the button is: a refusal painted out of view looks like a button that does
// nothing. A window (FormModal) and a settings form do it by themselves; a form that is neither says where it is
// (`useFormRefusal`, or `useRefusal` with `inView`), and a notice that answers a tap says so (`<InlineFeedback answers>`).
import { describe, expect, it } from 'vitest';

import { unseenAnswersInTheHub } from './__tests__/unseen-answers';

/** Notices that answer no press: something the page read by itself failed, and bringing it into view would move the
 *  page under whoever is on it. */
const NOBODY_PRESSED: Record<string, string> = {
  'apps/combo/frontend/pages/PublicMenuPage.vue#failure': 'the menu could not be read',
  'apps/customer/frontend/components/CustomerSearch.vue#failure': 'the search under the field being typed in failed',
  'apps/email_inbox/frontend/components/AccessPicker.vue#failure': 'the team could not be read',
  'apps/email_inbox/frontend/components/ThreadView.vue#error': 'the thread could not be read',
  'apps/expense/frontend/components/ExpensePeriodPicker.vue#error': 'the dates just picked, said right under them',
  'apps/flow/frontend/components/CatalogError.vue#error': 'the catalogue could not be read',
  'apps/inventory/frontend/components/ProductCategoriesField.vue#failure': 'the names of the categories already chosen could not be read',
  'apps/invoice/frontend/pages/PublicInvoicePage.vue#loadFailure': 'the receipt could not be read',
  'apps/online_booking/frontend/components/PersonalBooking.vue#loadError': 'the booking could not be read',
  'apps/online_booking/frontend/pages/PreviewPage.vue#slotsError': 'the free times could not be read',
  'apps/sale/frontend/components/pos/PosLoadState.vue#error': 'the till could not be read',
  'apps/website/frontend/components/SaveNotice.vue#error': 'the draft also saves itself; a press is answered by the page (useRefusedSave)',
  'apps/whatsapp_inbox/frontend/components/NumberConnection.vue#prepare.error': 'how to connect the number could not be read; «Retry» is on the notice itself',
  'apps/whatsapp_inbox/frontend/components/ThreadView.vue#error': 'the thread could not be read',
  'base/frontend/components/PageFrame.vue#refusal': 'the page could not be read',
};

/** The tax records' screens, which are changed only on their own. */
const TAX_RECORDS: Record<string, string> = {
  'apps/verifactu/frontend/components/RepresentationGrant.vue#problem': 'the signature of the representation',
  'apps/verifactu/frontend/pages/ConfigPage.vue#problem': 'the certificate',
  'apps/verifactu/frontend/pages/RecordDetailPage.vue#refused': 'sending a record again',
  'apps/verifactu/frontend/pages/SettingsPage.vue#refused': 'the settings of the tax records',
};

const STAYS = { ...NOBODY_PRESSED, ...TAX_RECORDS };

describe('the answer to a press is seen wherever the button is', () => {
  const found = unseenAnswersInTheHub();

  it('every refusal of the hub comes into view', () => {
    expect(found.filter((finding) => !(finding in STAYS))).toEqual([]);
  });

  it('what stays where it is painted is still there', () => {
    expect(Object.keys(STAYS).filter((finding) => !found.includes(finding))).toEqual([]);
  });
});
