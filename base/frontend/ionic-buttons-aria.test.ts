// The Ionic buttons hand the `aria-*` of their element to the button they draw inside once, as they load, and follow
// only a few afterwards (`ion-button`: its name, `aria-checked` and `aria-pressed`; the back, menu and floating buttons:
// none, not even their name). A bound one changes and a screen reader keeps hearing the first value: the till's cart
// button said «Open cart» with two items in the check. This guard reads the templates of base and of every app: a bound
// `aria-*` that Ionic does not follow goes through `v-native-aria` of `@erplora/ui`.
import { describe, expect, it } from 'vitest';

import { staleIonicAria } from '@erplora/ui/testing';

import { findingsByApp, hubFrontends } from './__tests__/frontend-sources';

/** Templates that already bound a state on an `ion-button` when this guard came in, with how many: their buttons move
 *  to the directive in hub#4018. None may bind more, and a template leaves the list once it binds none. */
const BEFORE_THE_GUARD: Readonly<Record<string, number>> = {
  'apps/expense/frontend/components/ExpenseDocument.vue': 1,
  'apps/invoice/frontend/components/CatalogPicker.vue': 1,
  'apps/invoice/frontend/components/SheetMore.vue': 1,
  'apps/invoice/frontend/components/SheetTemplatePicker.vue': 1,
  'apps/invoice/frontend/components/SheetTools.vue': 1,
  'apps/kitchen/frontend/components/KdsTicketActions.vue': 1,
  'apps/reports/frontend/components/BlockMenu.vue': 1,
  'apps/reports/frontend/components/ReportBlock.vue': 1,
  'apps/sale/frontend/components/checkout/CheckoutFoot.vue': 1,
  'apps/sale/frontend/components/pos/CartFooter.vue': 1,
  'apps/sale/frontend/components/pos/CartToolbar.vue': 1,
  'apps/sale/frontend/components/pos/ComboSheet.vue': 1,
  'apps/sale/frontend/components/pos/ModifierSheet.vue': 1,
  'apps/sale/frontend/components/pos/PosItemTile.vue': 1,
  'apps/sale/frontend/components/pos/ProductSearch.vue': 1,
  'apps/sale/frontend/components/pos/ScreenMenu.vue': 1,
  'apps/sale/frontend/components/pos/ServiceSearchResults.vue': 1,
  'apps/sale/frontend/components/sales/RefundForm.vue': 1,
  'apps/sales_order/frontend/components/OrderLines.vue': 1,
};

/** Each template that binds one, with where: `<path>:<line>`, once per `aria-*`. */
async function staleByTemplate(): Promise<Record<string, string[]>> {
  const byApp = await findingsByApp(hubFrontends({ ui: false }), (text, file) =>
    file.endsWith('.vue') ? staleIonicAria(text).map(({ line }) => line) : [],
  );
  const byTemplate: Record<string, string[]> = {};
  for (const where of Object.values(byApp).flat()) (byTemplate[where.replace(/:\d+$/, '')] ??= []).push(where);
  return byTemplate;
}

describe('the aria-* bound on the Ionic buttons of base and of every app', () => {
  it('a template binds none that Ionic does not follow: it goes through v-native-aria', async () => {
    const found = await staleByTemplate();
    expect(Object.entries(found).flatMap(([template, where]) => (template in BEFORE_THE_GUARD ? [] : where))).toEqual([]);
  });

  it('the templates that already bound one bind no more, and leave the list once they bind none', async () => {
    const found = await staleByTemplate();
    const counted = Object.fromEntries(Object.keys(BEFORE_THE_GUARD).map((template) => [template, found[template]?.length ?? 0]));
    expect(counted).toEqual(BEFORE_THE_GUARD);
  });
});
