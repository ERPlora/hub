// Test helper of the sale app's pages and components: `mountInShell` with its catalogues over base's and Taxes' (whose
// `useTaxName` names the territory's tax on every sale screen), the till, its people and the hub's business.
import type { SessionMe } from '@erplora/ui/shell';
import { vi } from 'vitest';
import type { Component, Ref } from 'vue';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import type { StreamCall } from '../../../../packages/ui/src/sdk/__tests__/live-harness';
import { type Answers, mountInShell, overBase, settle } from '../../../../base/frontend/__tests__/mount-in-shell';
import { business, IN_YEN as JAPANESE } from '../../../../base/frontend/__tests__/business';
import { expectSaveWaitsForMoney } from '../../../../base/frontend/__tests__/save-waits-for-money';
import type { Business } from '../../../../base/frontend/operations/business';
import type { SessionMeOut } from '../../../../frontend/sdk-types';
import serviceEn from '../../../service/frontend/locale/en.json';
import serviceEs from '../../../service/frontend/locale/es.json';
import taxEn from '../../../tax/frontend/locale/en.json';
import taxEs from '../../../tax/frontend/locale/es.json';
import type { TerritoryTaxKind } from '../../../tax/frontend/operations/jurisdiction';
import type { TaxSettingsOut } from '../../../tax/frontend/operations/settings';
import { ComposableHost } from './composable-host';
import en from '../locale/en.json';
import es from '../locale/es.json';

/** The business of the hub (`base.business.get`): one in Spain, in euros, unless a test says another
 *  (flow business-currency: the till's money is the business's). */
export { business, IN_YEN as JAPANESE, POLISH } from '../../../../base/frontend/__tests__/business';

/** Every permission of the sale app (owner, admin, manager: apps.py `role_permissions`) and what the
 *  till reads from the other apps (Inventory's catalog, Customers, Staff, Taxes). */
export const SALE_PERMISSIONS = [
  'sale.view_sale',
  'sale.add_sale',
  'sale.take_payment',
  'sale.sell_open_price',
  'sale.discount_over_limit',
  'sale.void_sale',
  'sale.refund_sale',
  'sale.view_paymentmethod',
  'sale.add_paymentmethod',
  'sale.manage_settings',
];
const READS = ['inventory.view_product', 'inventory.view_category', 'customer.view', 'customer.manage', 'staff.view', 'tax.view'];

export const MANAGER: SessionMe = withMenu('sale', {
  user: { id: 'u1', label: 'Ana' },
  permissions: [...SALE_PERMISSIONS, ...READS],
  menu: [],
  apps: [],
  language: 'en',
});

/** What an app of the till's session also says: what a manager may approve for the person. */
export type SaleSession = SessionMe & Pick<SessionMeOut, 'approvable'>;

/** The employee (the old cashier too): builds the check, charges it, reads the sales; the rest, with a manager's approval. */
export const EMPLOYEE: SaleSession = {
  ...withMenu('sale', {
    ...MANAGER,
    permissions: ['sale.view_sale', 'sale.add_sale', 'sale.take_payment', 'sale.view_paymentmethod', ...READS],
  }),
  approvable: ['sale.discount_over_limit', 'sale.refund_sale', 'sale.sell_open_price', 'sale.void_sale'],
};

/** An employee whose own role leaves charging out: builds checks and sends them to the kitchen, never charges them. */
export const NO_CHARGE: SaleSession = { ...EMPLOYEE, permissions: EMPLOYEE.permissions.filter((p) => p !== 'sale.take_payment') };

export interface MountOptions {
  props?: Record<string, unknown>;
  /** What `base.business.get` answers when the stream opens; `null`: it never answers (the currency unknown). */
  business?: Business | null;
  path?: string;
  locale?: 'en' | 'es';
  /** A ref: a session the test changes while the screen is open. */
  session?: SessionMe | Ref<SessionMe>;
  stubs?: Record<string, Component | boolean>;
  /** How every API call is answered from the start, the ones made while mounting included. */
  answer?: { status: number; body: unknown };
  /** Mounted into this element of the document, where Ionic loads its elements and draws their native parts. */
  attachTo?: HTMLElement;
  /** More to provide for this test (`provideListTools` of the shell's list tools). */
  provide?: Record<string | symbol, unknown>;
  /** API answers by path, in place before the component mounts (what it reads when it opens). */
  answers?: Answers;
}

export async function mountSale(component: Component, options: MountOptions = {}) {
  const first = options.answer;
  const api = first && (() => Response.json(first.body, { status: first.status }));
  // The till answers the business itself (`answerBusiness`), so the shell's mount is given none.
  const mounted = await mountInShell(
    component,
    { ...options, business: undefined, api },
    { path: '/sale/pos', session: MANAGER, messages: overBase({ ...taxEn, ...serviceEn, ...en }, { ...taxEs, ...serviceEs, ...es }), inDocFrom: 'component' },
  );

  /** The business answers once a piece follows it (on opening the stream, or on reopening it when a piece of the
   *  till appears later): it is the platform's, not what a test of the sale app looks at. */
  let businessAnswered = false;
  async function answerBusiness(): Promise<void> {
    const answer = options.business === undefined ? business() : options.business;
    if (businessAnswered || !answer || !mounted.client.stream.subscriptions('base.business.get').length) return;
    businessAnswered = true;
    await mounted.result('base.business.get', answer);
  }

  /** Opens the stream and answers the business, if a piece follows it; returns the call to push frames into. */
  async function live(): Promise<StreamCall> {
    const call = await mounted.live();
    await answerBusiness();
    return call;
  }

  /** The SDK reopens the stream 150 ms after the subscriptions change: results come on the new one. */
  async function reopen(): Promise<void> {
    await mounted.reopen();
    await answerBusiness();
  }

  return { ...mounted, live, reopen };
}

/** Taxes' settings of a business whose territory declares `tax_kind` (`tax.settings.get`, what every sale
 *  screen names the tax by). */
export function taxSettings(tax_kind: TerritoryTaxKind): TaxSettingsOut {
  const region_code = { vat: null, igic: 'ES-CN', ipsi: 'ES-CE' }[tax_kind];
  return { country_code: 'ES', region_code, regions: ['ES-CN', 'ES-CE', 'ES-ML'], tax_kind, updated_at: null };
}

/** Mounts `use` (a composable call) inside a component of the sale app's harness. */
export function mountComposable(use: () => void, options: Omit<MountOptions, 'props'> = {}) {
  return mountSale(ComposableHost, { ...options, props: { use } });
}

/** A piece of the till mounted with `business: null` waits for the business's money (hub#921, `expectSaveWaitsForMoney`):
 *  pressing `confirm` hands nothing up (`handed`: what it emitted or sent) and it is grey; then the business answers in
 *  yen (no decimals: «1500» read before it would go up as 150000) and `confirm` lights up. `submit`: its door past the
 *  grey button — none for the till's sheets, whose click reaches their handler grey or not. */
export function expectWaitsForTheYen(
  m: Awaited<ReturnType<typeof mountSale>>,
  confirm: string,
  handed: () => unknown[],
  submit: (() => unknown) | null = null,
): Promise<void> {
  const piece = { wrapper: m.wrapper, save: () => m.inDoc(confirm), amount: () => null, sent: handed, settle, submit };
  return expectSaveWaitsForMoney(piece, () => m.result('base.business.get', business(JAPANESE)));
}

/** What `run` scrolls into view (`Element.scrollIntoView`), element by element, once the page has settled. */
export async function scrolledWhile(run: () => Promise<void>): Promise<Element[]> {
  const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined);
  try {
    await run();
    await settle();
    return [...scrolled.mock.contexts] as Element[];
  } finally {
    scrolled.mockRestore();
  }
}

export * from '../../../../base/frontend/__tests__/mount-in-shell';
