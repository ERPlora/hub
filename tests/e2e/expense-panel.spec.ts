// flow: EXPENSE-F10, EXPENSE-F12, EXPENSE-F13
// The Panel of Expenses, the app's report with the balance in it: a year of expenses across categories and suppliers at
// the three sizes and in both themes, any dates chosen, a period with nothing in it, and whoever cannot see the business
// figures; next to them, Invoicing's revenue report, whose layout it follows. The year it fills is its own and is wiped
// after it.
import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { uniqueName } from './business';
import { snapAtSizes } from './expense-helpers';
import { api } from './hub-api';
import { hostPage, saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';

const SIZES = [
  { width: 390, height: 844 },
  { width: 820, height: 1180 },
  { width: 1280, height: 1000 },
] as const;
const YEAR = 2025;
const FILLED = `/expense/dashboard?period=${YEAR}-12`;
const NOTHING = '/expense/dashboard?period=2023-06';
/** Where the documents this spec makes say they are kept: what tells them apart to wipe them. */
const MARK = 'expense/e2e-panel/';
const turnedOn: string[] = [];

test.describe.configure({ mode: 'serial' });

/** name, category, kind, VAT rate and the base (an invoice) or the total (a receipt) of each month, in cents. */
const SUPPLIERS: [string, string, 'invoice' | 'receipt', number, (month: number) => number][] = [
  ['Makro Cash & Carry', 'goods', 'invoice', 10, (month) => 250000 + month * 3700],
  ['Distribuciones Mahou', 'goods', 'invoice', 21, (month) => 80000 + month * 2000],
  ['Iberdrola Clientes', 'supplies', 'invoice', 21, (month) => 30000 + month * 1500],
  ['Inmobiliaria Sol Levante', 'rent', 'invoice', 21, () => 150000],
  ['Frutas Hermanos García', 'goods', 'receipt', 0, (month) => 30000 + month * 1000],
  ['Gestoría Ruiz', 'services', 'invoice', 21, (month) => (month % 3 === 0 ? 25000 : 0)],
  ['Banco Sabadell', 'bank_fees', 'receipt', 0, () => 4500],
];
/** December's expenses as the balance counts them: the invoices' bases and the receipts' totals. */
const DECEMBER = '6.679,00';
/** July to December's, counted the same way: dates the selector has no calendar period for. */
const JULY_TO_DECEMBER = '37.844,00';
/** The December documents still to pay and when they fall due, in days from today. */
const UNPAID: Record<string, number> = { 'Iberdrola Clientes': -10, 'Makro Cash & Carry': 4, 'Distribuciones Mahou': 7, 'Inmobiliaria Sol Levante': 12 };

const quoted = (text: string) => `'${text.replaceAll("'", "''")}'`;
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

function expenseSql(index: number, month: number, [name, category, kind, rate, cents]: (typeof SUPPLIERS)[number]): string {
  const base = cents(month);
  if (!base) return '';
  const tax = Math.round((base * rate) / 100);
  const due = month === 12 && name in UNPAID ? day(UNPAID[name]) : null;
  const issued = `${YEAR}-${String(month).padStart(2, '0')}-${String(3 + index * 3).padStart(2, '0')}`;
  const file = `${name.toLowerCase().replaceAll(' ', '-')}-${month}.pdf`;
  const key = `${MARK}${index}-${month}.pdf`;
  const insert = `insert into expense_expense (id, kind, status, supplier_id, supplier_name, supplier_tax_id, number, issue_date,
    total, withholding_amount, category, paid, due_date, file_key, file_name, file_type, file_size, file_sha256,
    reading_failure, reading_attempts, confirmed_at, created_at, updated_at)
    select gen_random_uuid(), '${kind}', 'confirmed', s.id, s.name, s.tax_id, 'F-${month}-${index}', date '${issued}',
    ${kind === 'invoice' ? base + tax : base}, 0, '${category}', ${due === null}, ${due ? `date '${due}'` : 'null'},
    '${key}', ${quoted(file)}, 'application/pdf', 1000, md5('${key}a') || md5('${key}b'), '', 0, now(), now(), now()
    from expense_supplier s where s.tax_id = 'ZZ${index}' returning id`;
  if (kind === 'receipt') return `${insert};`;
  return `with made as (${insert}) insert into expense_expensetaxline (id, expense_id, base, rate, tax, position)
    select gen_random_uuid(), made.id, ${base}, ${rate}, ${tax}, 0 from made;`;
}

function toReviewSql(name: string, total: number, minutesAgo: number): string {
  const file = name ? `${name.toLowerCase().replaceAll(' ', '-')}.pdf` : 'ticket-gasolinera.jpg';
  const key = `${MARK}${file}`;
  return `insert into expense_expense (id, kind, status, supplier_name, supplier_tax_id, number, total, withholding_amount,
    category, paid, file_key, file_name, file_type, file_size, file_sha256, reading_failure, reading_attempts, created_at,
    updated_at) values (gen_random_uuid(), 'invoice', 'to_review', ${quoted(name)}, '', '', ${total}, 0, '', false,
    '${key}', ${quoted(file)}, 'application/pdf', 1000, md5('${key}a') || md5('${key}b'), '', 1,
    now() - interval '${minutesAgo} minutes', now());`;
}

function wipe(): void {
  psql(`delete from expense_expensetaxline where expense_id in (select id from expense_expense where file_key like '${MARK}%');
    delete from expense_expense where file_key like '${MARK}%'; delete from expense_supplier where tax_id like 'ZZ%';`);
}

function fill(): void {
  const suppliers = SUPPLIERS.map(([name], index) => `(gen_random_uuid(), ${quoted(name)}, 'ZZ${index}', now(), now())`);
  const expenses = SUPPLIERS.flatMap((supplier, index) => Array.from({ length: 12 }, (_, month) => expenseSql(index, month + 1, supplier)));
  const toReview = [toReviewSql('Leroy Merlin', 8990, 30), toReviewSql('', 0, 600), toReviewSql('Frutas Hermanos García', 21240, 5)];
  psql([`insert into expense_supplier (id, name, tax_id, created_at, updated_at) values ${suppliers.join(', ')};`, ...expenses, ...toReview].join('\n'));
}

test.beforeAll(async ({ browser }) => {
  const { context } = await hostPage(browser, A, { next: '/expense/dashboard' });
  await turnOnMissing(context, A, ['invoice', 'expense'], turnedOn);
  await context.close();
  wipe();
  fill();
});

test.afterAll(async ({ browser }) => {
  wipe();
  const { context } = await hostPage(browser, A);
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

async function reportReady(page: Page): Promise<void> {
  await expect(shown(page).getByTestId('expense-report-months-chart')).toHaveAttribute('data-state', 'ready');
  await expect(shown(page).getByTestId('expense-balance-expenses')).toHaveAttribute('data-state', 'ready');
  await expect(shown(page).getByTestId('expense-stat-review')).toHaveAttribute('data-state', 'ready');
}

test('EXPENSE-F10/F12: the Panel of a year of expenses, from the figures to the due dates, at three sizes and both themes', async ({ browser }) => {
  test.setTimeout(300_000);
  const { context, page } = await signedInSpanish(browser, SIZES[2], FILLED);
  context.setDefaultTimeout(30_000);
  try {
    await page.emulateMedia({ colorScheme: 'light' });
    await reportReady(page);
    await expect(shown(page).getByTestId('expense-period-current')).toHaveText(`diciembre de ${YEAR}`);
    await expect(shown(page).getByTestId('expense-balance-expenses').locator('.ep-stat-card__value')).toContainText(DECEMBER);
    await expect(shown(page).locator('.expense-report-section h2')).toHaveText([
      'Gastos por mes', 'Gastos por categoría', 'Proveedores con más gasto', 'Últimos por revisar', 'Próximos vencimientos',
    ]);
    await expect(shown(page).locator('[data-testid^="expense-supplier-"]').first()).toContainText('Makro Cash & Carry');
    await expect(shown(page).locator('[data-testid^="expense-supplier-"]')).toHaveCount(5);
    // The newest documents to review, five at most: the three this spec leaves, or newer ones another spec left.
    const toReview = shown(page).getByTestId('expense-report-review').locator('ion-item');
    await expect.poll(() => toReview.count()).toBeGreaterThanOrEqual(3);
    expect(await toReview.count()).toBeLessThanOrEqual(5);
    await expect(shown(page).getByTestId('expense-report-review')).toContainText('Subido:');
    await expect(shown(page).getByTestId('expense-report-upcoming')).toContainText('Vencido');
    await snapAtSizes(page, 'expense-panel-data', 'light', SIZES);
    await page.emulateMedia({ colorScheme: 'dark' });
    await snapAtSizes(page, 'expense-panel-data', 'dark', [SIZES[2]]);
    await page.emulateMedia({ colorScheme: 'light' });

    await page.setViewportSize(SIZES[2]);
    await shown(page).locator('[data-testid^="expense-supplier-"]').first().click();
    await expect(page).toHaveURL(/\/expense\/expenses\?/);
    await expect(page).toHaveURL(/supplier_id=/);
    await expect(page).toHaveURL(new RegExp(`period=${YEAR}-12`));
    await expect(shown(page).locator('.data-table')).toContainText('Makro Cash & Carry');
  } finally {
    await context.close();
  }
});

test('EXPENSE-F12: «Fechas» counts the days chosen, keeps them on reloading and opens the list on them, at three sizes', async ({ browser }) => {
  test.setTimeout(300_000);
  const { context, page } = await signedInSpanish(browser, SIZES[2], FILLED);
  context.setDefaultTimeout(30_000);
  try {
    await reportReady(page);
    await shown(page).getByTestId('expense-period-type').click();
    await page.locator('ion-select-popover ion-radio').filter({ hasText: /^Fechas$/ }).click();
    await expect(page).toHaveURL(new RegExp(`period=${YEAR}-12-01(/|%2F)${YEAR}-12-31`));
    await expect(shown(page).getByTestId('expense-period-previous')).toHaveCount(0);
    await expect(shown(page).getByTestId('expense-period-start')).toBeVisible();
    await expect(shown(page).getByTestId('expense-balance-expenses').locator('.ep-stat-card__value')).toContainText(DECEMBER);

    await page.goto(`/expense/dashboard?period=${YEAR}-07-01/${YEAR}-12-31`);
    await page.reload();
    await reportReady(page);
    await expect(shown(page).getByTestId('expense-balance-expenses').locator('.ep-stat-card__value')).toContainText(JULY_TO_DECEMBER);
    await saveSessionForTheSweep(context);
    await snapAtSizes(page, 'expense-panel-dates', 'light', SIZES);

    await page.setViewportSize(SIZES[2]);
    await shown(page).locator('[data-testid^="expense-category-"]').first().click();
    await expect(page).toHaveURL(/\/expense\/expenses\?/);
    await expect(page).toHaveURL(new RegExp(`date_from=${YEAR}-07-01&date_to=${YEAR}-12-31`));
    await expect(shown(page).getByTestId('expense-period-end')).toBeVisible();
    await expect(shown(page).getByTestId('expense-period-previous')).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test('EXPENSE-F12: a period with nothing in it says so in each block, never a blank page', async ({ browser }) => {
  test.setTimeout(240_000);
  const { context, page } = await signedInSpanish(browser, SIZES[2], NOTHING);
  context.setDefaultTimeout(30_000);
  try {
    await reportReady(page);
    await expect(shown(page).getByTestId('expense-balance-expenses').locator('.ep-stat-card__value')).toHaveText(/^0,00\s*€$/);
    await expect(shown(page).getByText('No hay gastos confirmados en este periodo')).toHaveCount(2);
    await snapAtSizes(page, 'expense-panel-empty', 'light', SIZES);
  } finally {
    await context.close();
  }
});

/** The employee with a role of their own that sees the expenses but not the balance, for `use`; their role after it. */
async function withoutTheBalance(browser: Browser, use: (context: BrowserContext, page: Page) => Promise<void>): Promise<void> {
  // The employee is in the business once they have signed in.
  await (await hostPage(browser, A, { credentials: EMPLOYEE })).context.close();
  const owner = await hostPage(browser, A);
  const made = await api<{ key: string }>(owner.context, A, 'POST', '/roles', { based_on: 'hub_accountant', name: uniqueName('Gestoría sin balance') });
  expect(made.status).toBe(200);
  const role = made.data.key;
  const person = psql(`select username from auth_user where email = '${EMPLOYEE.email}'`);
  try {
    expect((await api(owner.context, A, 'POST', '/roles/update', { role, states: { 'expense.view_balance': 'off' } })).status).toBe(200);
    expect((await api(owner.context, A, 'POST', '/roles/assign', { person, role })).status).toBe(200);
    const employee = await hostPage(browser, A, { credentials: EMPLOYEE, viewport: SIZES[2], next: '/expense/dashboard' });
    await employee.context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
    await employee.page.reload();
    try {
      await use(employee.context, employee.page);
    } finally {
      await employee.context.close();
    }
  } finally {
    await api(owner.context, A, 'POST', '/roles/assign', { person, role: 'hub_employee' });
    await api(owner.context, A, 'POST', '/roles/delete', { role });
    await owner.context.close();
  }
}

test('EXPENSE-F10: whoever cannot see the business figures is told so, never shown zeros, and keeps what is left to review', async ({ browser }) => {
  test.setTimeout(240_000);
  await withoutTheBalance(browser, async (context, page) => {
    context.setDefaultTimeout(30_000);
    await expect(shown(page).getByTestId('expense-report-restricted')).toBeVisible();
    await expect(shown(page).getByText('No tienes permiso para ver las cifras del negocio')).toBeVisible();
    await expect(shown(page).getByTestId('expense-stat-review')).toHaveAttribute('data-state', 'ready');
    await expect(shown(page).getByTestId('expense-balance-income')).toHaveCount(0);
    await expect(shown(page).getByTestId('expense-report-review').locator('ion-item').first()).toContainText('Subido:');
    await snapAtSizes(page, 'expense-panel-restricted', 'light', SIZES);
  });
});

test("the Panel next to Invoicing's revenue report, whose layout it follows", async ({ browser }) => {
  test.setTimeout(180_000);
  const { context, page } = await signedInSpanish(browser, SIZES[2], '/invoice/revenue');
  context.setDefaultTimeout(30_000);
  try {
    await expect(shown(page).getByTestId('invoice-revenue-months')).toHaveAttribute('data-state', /ready|empty/);
    await snapAtSizes(page, 'expense-panel-compare-invoice', 'light', [SIZES[1], SIZES[2]]);
  } finally {
    await context.close();
  }
});

const ORDINALS = ['1.er', '2.º', '3.er', '4.º'];

/** The quarter in course and the one before it, as the period selector names them and as the Panel's address says them. */
function quarters(today = new Date()) {
  const index = Math.floor(today.getMonth() / 3) + 1;
  const year = today.getFullYear();
  const [previousYear, previousIndex] = index === 1 ? [year - 1, 4] : [year, index - 1];
  return {
    current: { label: `${ORDINALS[index - 1]} trimestre de ${year}`, code: `${year}-Q${index}` },
    previous: { label: `${ORDINALS[previousIndex - 1]} trimestre de ${previousYear}` },
  };
}

/** The month in course as the period selector names it: «diciembre de 2026». */
const monthInCourse = () => new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric' }).format(new Date());

async function chooseKind(page: Page, panel: Locator, kind: RegExp): Promise<void> {
  await panel.getByTestId('expense-period-type').click();
  await page.locator('ion-select-popover ion-radio').filter({ hasText: kind }).click();
  await expect(page.locator('ion-select-popover')).toHaveCount(0);
}

async function onHome(page: Page): Promise<Locator> {
  await page.goto('/');
  const panel = shown(page).locator('.expense-panel');
  await expect(panel.getByTestId('expense-panel-balance')).toHaveAttribute('data-state', /ready|empty/);
  await panel.scrollIntoViewIfNeeded();
  return panel;
}

// The balance panel on the Home: the device keeps the kind of period chosen in it for the next visit, never the period
// reached with the arrows, and the panel opens the Panel on the period it shows.
test('EXPENSE-F13: the Home panel reads the quarter chosen in it, keeps it for the next visit and opens the Panel on it', async ({ browser }) => {
  test.setTimeout(240_000);
  const { context, page } = await signedInSpanish(browser, SIZES[2], '/');
  context.setDefaultTimeout(30_000);
  const { current, previous } = quarters();
  try {
    const panel = await onHome(page);
    const balance = panel.getByTestId('expense-panel-balance');
    await expect(balance).toContainText('Resultado del mes');

    await chooseKind(page, panel, /^Trimestre$/);
    await expect(panel.getByTestId('expense-period-current')).toHaveText(current.label);
    await expect(balance).toContainText('Resultado del trimestre');
    await expect(balance).toHaveAttribute('data-state', /ready|empty/);
    await snapAtSizes(page, 'expense-home-quarter', 'light', SIZES);
    await page.setViewportSize(SIZES[2]);

    await panel.getByTestId('expense-period-previous').click();
    await expect(panel.getByTestId('expense-period-current')).toHaveText(previous.label);
    const again = await onHome(page);
    await expect(again.getByTestId('expense-period-current')).toHaveText(current.label);
    await expect(again.getByTestId('expense-panel-balance')).toContainText('Resultado del trimestre');

    await again.getByTestId('expense-panel-balance').click();
    await expect(page).toHaveURL(new RegExp(`/expense/dashboard\\?period=${current.code}$`));
    await expect(shown(page).getByTestId('expense-period-current')).toHaveText(current.label);
  } finally {
    await context.close();
  }
});

test('EXPENSE-F13: from «Trimestre» back to «Mes», and back on the Home from Expenses, the panel is on the month in course', async ({ browser }) => {
  test.setTimeout(240_000);
  const { context, page } = await signedInSpanish(browser, SIZES[2], '/');
  context.setDefaultTimeout(30_000);
  const { current } = quarters();
  try {
    const panel = await onHome(page);
    const period = panel.getByTestId('expense-period-current');
    await chooseKind(page, panel, /^Trimestre$/);
    await expect(period).toHaveText(current.label);
    await chooseKind(page, panel, /^Mes$/);
    await expect(period).toHaveText(monthInCourse());

    await panel.getByTestId('expense-period-previous').click();
    await expect(period).not.toHaveText(monthInCourse());
    await panel.getByTestId('expense-panel-review').click();
    await expect(page).toHaveURL(/\/expense\/expenses\?/);
    await page.goBack();
    const back = shown(page).locator('.expense-panel');
    await expect(back.getByTestId('expense-period-current')).toHaveText(monthInCourse());
    await expect(back.getByTestId('expense-panel-balance')).toContainText('Resultado del mes');
    await expect(back.getByTestId('expense-panel-balance')).toHaveAttribute('data-state', /ready|empty/);
    await snapAtSizes(page, 'expense-home-month-back', 'light', SIZES);
  } finally {
    await context.close();
  }
});
