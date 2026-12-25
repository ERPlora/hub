// @vitest-environment node
// Guardrail of the red notice on top of a window, a sheet or any form (hub#3322): it goes as soon as the person changes
// something, and the next try says it again if it is still so. FormModal does it by itself; a form that paints its own
// notice shows it while `showsError` of useFormRefusal (or useRefusal) says so, or empties it on any change.
import { describe, expect, it } from 'vitest';

import { heldNoticesInTheHub } from './__tests__/held-notices';

const READING = 'what could not be read: no change of the person mends it, trying again does';
const ONE_TAP = 'a tap that did not work: nothing was typed for it, and the next tap says it afresh';
const FISCAL = 'fiscal code already checked against the tax agency, changed only by hand';

/** The notices that stay on purpose, by `<file>#<what they say>`: they are about nothing the person types or chooses
 *  there. One the tree no longer has leaves the list. */
const STAYS: Record<string, string> = {
  'apps/chat/frontend/components/TeamConversation.vue#blockError': ONE_TAP,
  'apps/combo/frontend/pages/PublicMenuPage.vue#failure': READING,
  'apps/email_inbox/frontend/components/AccessPicker.vue#failure': READING,
  'apps/email_inbox/frontend/components/ConversationPane.vue#noting.deleteError': ONE_TAP,
  'apps/expense/frontend/components/ExpensePeriodPicker.vue#error': 'worked out from the dates chosen now, so it goes with them',
  'apps/inventory/frontend/components/CategoryReorderModal.vue#loadError': READING,
  'apps/inventory/frontend/components/ProductDetailModal.vue#error': ONE_TAP,
  'apps/invoice/frontend/pages/InvoiceDocumentPage.vue#paid.refused': ONE_TAP,
  'apps/invoice/frontend/pages/PublicInvoicePage.vue#loadFailure': READING,
  'apps/kitchen/frontend/pages/DisplayPage.vue#actionError': ONE_TAP,
  'apps/online_booking/frontend/pages/PreviewPage.vue#slotsError': 'useFreeTimes empties it when the services, the professional or the day change',
  'apps/reports/frontend/components/ReportBlock.vue#csvError': ONE_TAP,
  'apps/sale/frontend/components/checkout/CheckoutSteps.vue#failures': 'the sale is already charged: what is left is to try again',
  'apps/sale/frontend/components/pos/KitchenTickets.vue#refused': ONE_TAP,
  'apps/sales_order/frontend/components/OrderPanel.vue#failure': 'useTakeOrder empties it when the order changes',
  'apps/service/frontend/components/GrantRedeemModal.vue#checkFailure': READING,
  'apps/staff/frontend/components/MemberFormModal.vue#loadError': READING,
  'apps/staff/frontend/components/MemberSchedules.vue#pageError': ONE_TAP,
  'apps/verifactu/frontend/components/RepresentationGrant.vue#problem': FISCAL,
  'apps/verifactu/frontend/pages/ConfigPage.vue#problem': FISCAL,
  'apps/whatsapp_inbox/frontend/components/ChannelSettings.vue#retry.error': ONE_TAP,
  'base/frontend/components/ApiKeysPanel.vue#copyError': ONE_TAP,
  'base/frontend/components/DevicesCard.vue#pruneError': ONE_TAP,
  'base/frontend/components/DevicesCard.vue#removeError': ONE_TAP,
  'base/frontend/components/PinPolicyCard.vue#error': ONE_TAP,
  'base/frontend/pages/PersonPage.vue#pinError': ONE_TAP,
};

/** `<file>#<what it says>` of a notice found, as STAYS lists it. */
const listedAs = (finding: string): string => `${finding.split(':')[0]}#${/ says ([^,]+(?:, [\w$.]+)*), which stays/.exec(finding)?.[1]}`;

describe('the red notice on top of a form goes with the first change (hub#3322)', () => {
  it('no form of the hub leaves a notice of its own there once something is changed', () => {
    expect(heldNoticesInTheHub().filter((finding) => !(listedAs(finding) in STAYS))).toEqual([]);
  });

  it('a notice listed as staying on purpose is still in the tree', () => {
    const found = new Set(heldNoticesInTheHub().map(listedAs));
    expect(Object.keys(STAYS).filter((entry) => !found.has(entry))).toEqual([]);
  });
});
