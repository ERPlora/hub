// @vitest-environment node
// The answer to a press is seen wherever the button is: an answer painted out of view looks like a button that does
// nothing. What a press writes is followed to where the page paints it, whatever its shape: a notice away from the button
// says it answers (`<InlineFeedback answers>`), in a window too, where only the main button's refusal comes into view by
// itself; a form a press opens or fills away from its button is brought into view (a focus, or `scrollIntoView`); a form's
// refusal knows where its form is (`useFormRefusal`, or `useRefusal` with `inView`).
import { describe, expect, it } from 'vitest';

import { hubFile, SOURCES } from './__tests__/form-modal-field-names';
import { silentRowActions } from './__tests__/row-action-answers';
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

/** What a press writes that is no unseen answer: the press is answered where it is seen, or the notice is there from the
 *  moment the page opens, so bringing it into view would move the page as it opens. */
const SEEN_ANOTHER_WAY: Record<string, string> = {
  'apps/flow/frontend/components/NewFlowBody.vue#beingSaved': 'the draft being saved is kept so «This draft is gone» does not come up while it saves; no press shows it',
  'apps/sale/frontend/components/checkout/CheckoutPanel.vue#finished': 'the till could not be read: a charge under way holds that notice back, and «Retry» is on the notice itself',
  'apps/verifactu/frontend/components/RepresentationGrant.vue#answered': 'the state of the representation, painted from the live configuration since the page opens; sending it is answered with a toast',
  'apps/verifactu/frontend/components/RepresentationGrant.vue#section[verifactu-grant-form]': '«Send again» gives way to the form, which opens right where the button was',
  'apps/verifactu/frontend/components/RepresentationGrant.vue#template': 'the part of that same form for a company',
  'apps/verifactu/frontend/pages/SettingsPage.vue#fresh': 'the result opens right under «Test the connection», the time of the run first; its notice is there since the page opens with the last result',
  'apps/website/frontend/pages/WebsitePage.vue#save.error': '«Save» and «Publish» bring what was refused into view (useRefusedSave); the draft also saves itself, which must not move the page',
};

describe('the answer to a press is seen wherever the button is', () => {
  const found = unseenAnswersInTheHub();
  const listed = { ...NOBODY_PRESSED, ...SEEN_ANOTHER_WAY };

  it('every answer of the hub comes into view', () => {
    expect(found.filter((finding) => !(finding in listed))).toEqual([]);
  });

  it('what stays where it is painted is still there', () => {
    expect(Object.keys(listed).filter((finding) => !found.includes(finding))).toEqual([]);
  });
});

/** Row actions with nothing more to say: what they did is on view at 375 px too, where a list folds its columns. */
const SEEN_IN_THE_LIST: Record<string, string> = {
  'apps/email_inbox/frontend/components/AccountSettings.vue#email_inbox.account.microsoft_sign_in': "the browser leaves for Microsoft's page",
  'apps/kitchen/frontend/pages/TicketsPage.vue#kitchen.ticket.start, kitchen.ticket.ready, kitchen.ticket.serve, kitchen.ticket.recall': '«Status» stays beside the ticket on a phone',
  'apps/kitchen/frontend/pages/TicketsPage.vue#kitchen.ticket.cancel': '«Status» stays beside the ticket on a phone',
  'apps/schedule/frontend/components/OverridesList.vue#remove': 'it is deleted: its row leaves',
  'apps/schedule/frontend/components/SpecialDaysList.vue#remove': 'it is deleted: its row leaves',
  'apps/service/frontend/pages/ServicesPage.vue#service.service.archive': 'the list shows either the archived ones or the rest: its row leaves',
  'apps/service/frontend/pages/ServicesPage.vue#service.service.restore': 'the list shows either the archived ones or the rest: its row leaves',
  'apps/staff/frontend/components/MemberSchedules.vue#staff.schedule.set_active': '«Active» stays beside the schedule on a phone',
  'apps/staff/frontend/pages/MembersPage.vue#staff.member.deactivate': '«Status» stays beside the name on a phone',
  'apps/staff/frontend/pages/TimeOffPage.vue#staff.time_off.approve': '«Status» stays beside the name on a phone',
  'apps/staff/frontend/pages/TimeOffPage.vue#staff.time_off.reject': '«Status» stays beside the name on a phone',
  'apps/staff/frontend/pages/TimeOffPage.vue#staff.time_off.cancel': '«Status» stays beside the name on a phone',
};

// A list folds its columns by the room it has: an action that changes one of them leaves its row as it was on a phone,
// and whoever pressed cannot tell. It says what became of the row (`sayRowChanged`, or a notice of its own).
describe('an action of a row says what it did', () => {
  const found = [...SOURCES.keys()].flatMap((path) => silentRowActions(path, hubFile));

  it('every one that changes its row says so', () => {
    expect(found.filter((finding) => !(finding in SEEN_IN_THE_LIST))).toEqual([]);
  });

  it('what the list shows by itself is still there', () => {
    expect(Object.keys(SEEN_IN_THE_LIST).filter((finding) => !found.includes(finding))).toEqual([]);
  });
});
