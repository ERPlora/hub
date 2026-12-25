// flow: BASE-F138 REPORTS-F09
// A list opened from its link with a filter that is searched for (a supplier, a person, a category…): the filters panel,
// the PDF and the report of «Analizar» say what was picked by its name, never by the id the address holds; what no
// longer exists says «No disponible».
import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { downloadFrom, openFilters, pressPiece } from './list-tools-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { FLEET_SIZES, horizontalOverflow, shown, testid } from './page-on-view';
import { psql } from './psql';
import { inBusinessA, localOwner } from './reports-local-auth';
import { A } from './stack';

const RUN = Date.now().toString(36);
const MAILBOX = `filtros-${RUN}@salon.example`;
const NOBODY = '0199aaaa-0000-7000-8000-000000004504';

interface Made {
  supplier: string;
  member: string;
  customer: string;
  person: string;
  personName: string;
  method: string;
}

let made: Made;

/** A list as its link opens it: its table, its filter's field and value, and the name to read. */
interface Linked {
  list: string;
  path: string;
  table: string;
  field: string;
  value: () => string;
  name: () => string;
  /** What the heading of the PDF and the report call the filter. */
  says: string;
}

const LISTS: Linked[] = [
  { list: 'Ventas', path: '/sale/sales?period=all', table: 'sales-table', field: 'payment_method_name', value: () => made.method, name: () => 'Tarjeta', says: 'Pago' },
  { list: 'Gastos', path: '/expense/expenses?period=all', table: 'expense-table', field: 'supplier_id', value: () => made.supplier, name: () => `Proveedor ${RUN}`, says: 'Proveedor' },
  { list: 'Propinas', path: '/tip/tips?period=all', table: 'tip-list', field: 'member_id', value: () => made.member, name: () => `Ana Ruiz ${RUN}`, says: 'Para' },
  { list: 'Personal', path: '/staff/members?', table: 'staff-members', field: 'user_id', value: () => made.person, name: () => made.personName, says: 'Usuario del Hub' },
  { list: 'Ausencias', path: '/staff/time-off?', table: 'staff-time-off', field: 'member_id', value: () => made.member, name: () => `Ana Ruiz ${RUN}`, says: 'Miembro' },
  { list: 'Reglas de impuestos', path: '/tax/rules?', table: 'tax-rules', field: 'tax_category_key', value: () => 'restaurant.food', name: () => 'Restauración — comida (restaurant.food)', says: 'Categoría' },
  { list: 'Alias de impuestos', path: '/tax/aliases?', table: 'tax-aliases', field: 'tax_category_key', value: () => 'restaurant.food', name: () => 'Restauración — comida (restaurant.food)', says: 'Categoría' },
];

appsOnForTheFile(['customer', 'tax', 'invoice', 'staff', 'sale', 'tip', 'expense', 'email_inbox', 'reports']);
test.describe.configure({ timeout: 300_000 });

async function posted(context: BrowserContext, path: string, body: Record<string, unknown>): Promise<string> {
  const answer = await api<{ id: string }>(context, A, 'POST', path, body);
  expect([200, 201], `${path}: ${JSON.stringify(answer.data)}`).toContain(answer.status);
  return answer.data.id;
}

test.beforeAll(async ({ browser }) => {
  const { context } = await localOwner(browser, FLEET_SIZES[0], { language: 'es' });
  const methods = await api<{ rows: { type: string; name: string }[] }>(context, A, 'GET', '/sale/payment_methods');
  const member = await posted(context, '/staff/members', { first_name: 'Ana', last_name: `Ruiz ${RUN}` });
  const customer = await posted(context, '/customer/customers', { name: `Clara Sanz ${RUN}` });
  await context.close();
  const rest = inBusinessA<{ supplier: string; person: string; personName: string }>(
    [
      'import json',
      'from apps.email_inbox.models import Account, AccountAccess',
      'from apps.expense.models import Supplier',
      'from base.models import HubUser',
      'from base.queries.people import team_name',
      'person = HubUser.objects.get(username="reports-e2e-owner")',
      `supplier = Supplier.objects.create(name="Proveedor ${RUN}")`,
      `box = Account.objects.create(address="${MAILBOX}", imap_host="imap.example", imap_port=993, imap_security="ssl", imap_username="x", smtp_host="smtp.example", smtp_port=465, smtp_security="ssl", smtp_username="x", password_token="sealed", status=Account.Status.CONNECTED)`,
      'AccountAccess.objects.create(account=box, person=person)',
      'print(json.dumps({"supplier": str(supplier.pk), "person": str(person.pk), "personName": str(team_name(person))}))',
    ].join('; '),
  );
  made = { member, customer, method: methods.data.rows.find((row) => row.type === 'card')!.name, ...rest };
});

test.afterAll(() => {
  psql(`delete from expense_supplier where name = 'Proveedor ${RUN}'`);
  psql(`delete from staff_member where last_name = 'Ruiz ${RUN}'`);
  psql(`delete from customer_customer where name = 'Clara Sanz ${RUN}'`);
  psql(`delete from email_inbox_accountaccess where account_id in (select id from email_inbox_account where address = '${MAILBOX}')`);
  psql(`delete from email_inbox_account where address = '${MAILBOX}'`);
});

const linked = (at: Linked, value: string): string => `${A}${at.path}${at.path.endsWith('?') ? '' : '&'}${at.field}=${encodeURIComponent(value)}`;

/** What the filters panel says was picked in the list's filter. */
async function pickedOnThePanel(page: Page, at: Linked, name: string): Promise<void> {
  await openFilters(page, at.table);
  await expect(testid(page, `${at.table}-filter-${at.field}-chosen`)).toHaveText(name);
}

/** `look` at the owner's page in Spanish, at a desk's size to begin with. */
async function asOwner(browser: Browser, look: (page: Page) => Promise<void>): Promise<void> {
  const { context, page } = await localOwner(browser, FLEET_SIZES[0], { language: 'es' });
  try {
    await look(page);
  } finally {
    await context.close();
  }
}

/** `address` opened at the three sizes, with what `ready` waits for, and its capture under `name`. */
async function capturedAtEachSize(page: Page, address: string, name: string, ready: () => Promise<void>): Promise<void> {
  for (const size of FLEET_SIZES) {
    await page.setViewportSize(size);
    await page.goto(address);
    await ready();
    expect(await horizontalOverflow(page), `${name} ${size.width}`).toBe(0);
    await capture(page, `searched-filter-${name}-${size.width}x${size.height}`);
  }
  await page.setViewportSize(FLEET_SIZES[0]);
}

for (const at of LISTS) {
  test(`${at.list}: opened from its link, its filter says the name in the panel, the PDF and the report`, async ({ browser }) => {
    await asOwner(browser, async (page) => {
      const address = linked(at, at.value());
      await capturedAtEachSize(page, address, at.table, async () => {
        await pickedOnThePanel(page, at, at.name());
        await testid(page, `${at.table}-filter-${at.field}-chosen`).scrollIntoViewIfNeeded();
      });
      await page.goto(address);
      const asked = page.waitForRequest((request) => new URL(request.url()).pathname.endsWith('/lists/export'));
      await expect(testid(page, `${at.table}-filters-toggle`)).toBeVisible();
      await downloadFrom(page, at.table, 'pdf');
      expect(new URL((await asked).url()).searchParams.getAll('shown')).toContain(`${at.says}: ${at.name()}`);
      await expect(page.locator('ion-popover:visible')).toHaveCount(0);
      await pressPiece(page, at.table, 'Analizar');
      await expect(page).toHaveURL(/\/reports\/reports\/[0-9a-f-]+$/);
      await expect(shown(page).locator('.notebook__chips ion-chip').first()).toContainText(`${at.says}: ${at.name()}`);
    });
  });
}

test('a filter whose supplier no longer exists says «No disponible», and the list has no error', async ({ browser }) => {
  await asOwner(browser, async (page) => {
    const expenses = LISTS.find((at) => at.list === 'Gastos')!;
    await page.goto(linked(expenses, NOBODY));
    await pickedOnThePanel(page, expenses, 'No disponible');
    await expect(shown(page).getByRole('alert')).toHaveCount(0);
  });
});

test('Bandeja de correo: its chips say the person and the customer of its link by their names', async ({ browser }) => {
  await asOwner(browser, async (page) => {
    await capturedAtEachSize(page, `${A}/email_inbox/inbox?assigned=${made.person}&customer_id=${made.customer}`, 'email-inbox', async () => {
      await expect(testid(page, 'email-inbox-chip-assigned')).toContainText(made.personName);
      await expect(testid(page, 'email-inbox-chip-customer_id')).toContainText(`Clara Sanz ${RUN}`);
    });
  });
});
