// flow: EXPENSE-F11, COMBO-F02, INVOICE-F08, TABLE-F02, PAYMENT-F02, KITCHEN-F22, SERVICE-F21, CUSTOMER-F16, CUSTOMER-F32, BASE-F127
// hub#3366 — in a form no field's raised label is covered by, or glued to, what sits above it. An outlined field draws
// its label over its top edge: in «Edit supplier» of Expenses the label of «Tax ID» sat under the edge of «Name», and
// the same kind of fault showed earlier in «New payment», «Spend a session», «Erase personal data», «Health and
// allergies» and the window that cancels a kitchen ticket. Measured in Chrome at 390, 834 and 1440, against hub `a`, in
// those forms and in the windows the other form specs open («New menu», «Rectify», «New table»); «New role», whose
// first field already keeps a margin of its own, is a control. Every form opens as the spec of its flow opens it
// (form-windows.ts), in a page of its own for each size, and must raise at least one label under something.
import { type BrowserContext, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { cleanUp as cleanCards, createCard, e2eName, inputOf, spanishMobile } from './customer-helpers';
import { expectLabelsClear } from './field-labels';
import * as forms from './form-windows';
import { cleanInvoices, issueByHand, readyToInvoice } from './invoice-helpers';
import { cleanTickets } from './kitchen-helpers';
import { hostPage } from './login';
import { THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { cleanUp as cleanServices, named, post } from './service-helpers';
import { A } from './stack';
import { untilStill } from './still';

const APPS = ['tax', 'customer', 'invoice', 'expense', 'inventory', 'combo', 'sale', 'table', 'kitchen', 'payment', 'staff', 'service'];
const SUPPLIER = { name: 'E2E Labels Ferretería Pérez', taxId: 'ZZL3366' };
const TICKET = 'e2e labels ticket';
const turnedOn: string[] = [];
const made = { invoice: '', ticket: '', card: '', voucher: '', grant: '' };

interface FormUnderTest {
  key: string;
  path: () => string;
  open: (page: Page) => Promise<Locator>;
}

/** A customer of its own for each opening: the permission «Health and allergies» asks for is given once. */
async function healthOfANewCard(page: Page): Promise<Locator> {
  const card = await createCard(page.context(), { name: e2eName('Labels Health') });
  const health = await forms.openHealth(page, card.id);
  await health.locator('[data-testid=customer-health-allergies-input] textarea').fill('PPD');
  return health;
}

const FORMS: readonly FormUnderTest[] = [
  { key: 'expense-supplier', path: () => '/expense/suppliers', open: (page) => forms.openSupplier(page, SUPPLIER) },
  { key: 'combo-new-menu', path: () => '/combo/menus', open: forms.openNewMenu },
  { key: 'invoice-rectify', path: () => `/invoice/invoices/${made.invoice}`, open: forms.openRectify },
  { key: 'table-new', path: () => '/table/tables', open: forms.openNewTable },
  { key: 'payment-new', path: () => '/payment/payments', open: forms.openNewPayment },
  {
    key: 'kitchen-ticket-cancel',
    path: () => '/kitchen/tickets',
    open: async (page) => {
      const dialog = await forms.openTicketCancel(page, { id: made.ticket, label: TICKET });
      await inputOf(dialog, 'kitchen-tickets-cancel-reason').fill('Guest left');
      return dialog;
    },
  },
  { key: 'service-redeem', path: () => '/service/packages', open: (page) => forms.openRedeem(page, made.voucher, made.grant) },
  {
    key: 'customer-erase',
    path: () => '/customer/customers',
    open: async (page) => {
      const panel = await forms.openErase(page, made.card);
      await inputOf(panel, 'customer-erase-reason').fill('Asked at the counter');
      return panel;
    },
  },
  { key: 'customer-health', path: () => '/customer/customers', open: healthOfANewCard },
  { key: 'role-new', path: () => '/employees#roles', open: forms.openNewRole },
];

function cleanAll(): void {
  psql(`delete from expense_supplier where tax_id = '${SUPPLIER.taxId}';`);
  cleanTickets(TICKET);
  cleanServices();
  cleanCards();
}

/** What the forms open on: a supplier, an invoice, a ticket, a customer, and a voucher with a session to spend. */
async function makeWhatTheFormsOpen(context: BrowserContext): Promise<void> {
  psql(`insert into expense_supplier (id, name, tax_id, created_at, updated_at)
    values (gen_random_uuid(), '${SUPPLIER.name}', '${SUPPLIER.taxId}', now(), now());`);
  made.ticket = (await post<{ id: string }>(context, '/kitchen/tickets', { label: TICKET, items: [{ name: 'Dish', quantity: '1' }] })).id;
  made.card = (await createCard(context, { name: e2eName('Labels Erase'), phone: spanishMobile() })).id;
  const service = await post<{ id: string }>(context, '/service/services', { name: named('Labels cut'), price: 2000, tax_category_key: 'service.generic' });
  const customer = await post<{ id: string }>(context, '/customer/customers', { name: named('Labels Lucía') });
  const voucher = await post<{ id: string }>(context, '/service/packages', { name: named('Labels voucher'), max_uses: 5, items: [{ service_id: service.id }] });
  made.voucher = voucher.id;
  made.grant = (await post<{ id: string }>(context, '/service/grants', { package_id: voucher.id, customer_id: customer.id, amount: 0 })).id;
}

test.beforeAll(async ({ browser }) => {
  cleanAll();
  const { context } = await hostPage(browser, A, { next: '/' });
  await turnOnMissing(context, A, APPS, turnedOn);
  await makeWhatTheFormsOpen(context);
  await context.close();
  const invoicing = await readyToInvoice(browser);
  made.invoice = (
    await issueByHand(invoicing, {
      customer_name: 'E2E Labels Peluquería Sol',
      customer_tax_id: 'B12345674',
      customer_address: 'Calle Luna 3',
      lines: [{ description: 'Corte', quantity: '1', unit_price: 2000, tax_rate: '21' }],
    })
  ).id;
  await invoicing.close();
});

test.afterAll(async ({ browser }) => {
  cleanInvoices();
  cleanAll();
  const { context } = await hostPage(browser, A, { next: '/' });
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

for (const form of FORMS) {
  test(`${form.key}: every raised label clear of what sits above it, at 390, 834 and 1440`, async ({ browser }) => {
    const { context } = await hostPage(browser, A, { next: '/' });
    for (const size of THREE_SIZES) {
      const page = await context.newPage();
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.goto(form.path());
      await untilStill(page);
      const fields = await form.open(page);
      await untilStill(page);
      await expectLabelsClear(fields, `${form.key} at ${size.label}`);
      await page.close();
    }
    await context.close();
  });
}
