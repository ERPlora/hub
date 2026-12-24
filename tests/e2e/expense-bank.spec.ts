// flow: EXPENSE-F20, EXPENSE-F21, EXPENSE-F22, EXPENSE-F23, EXPENSE-F24, EXPENSE-F25, EXPENSE-F26, EXPENSE-F27, EXPENSE-F28,
// EXPENSE-F29, EXPENSE-F01
// The bank of Expenses: a month's statement in CSV, made up here, with two charges that match expenses already uploaded,
// one whose invoice is uploaded with another amount and is linked by hand, a bank fee, a payroll and a charge whose
// invoice is missing; imported, matched, linked, counted on the Dashboard, justified and deleted, at four sizes
// and in both themes; and a statement in PDF, which waits «Reading» (the stack relays no reading) and then says how it
// was read; and both files dropped on the screen with the list of statements open. A PDF over 25 MB is refused with that limit there and in the list of Expenses. The expenses and the
// statements are its own and are wiped after it.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect, type Page, test, type ViewportSize } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { documentPdf } from './expense-helpers';
import { dragFiles, middleOf, watchDrops } from './file-drop';
import { hostPage, signedInSpanish } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { psql } from './psql';
import { filterBy, rowAction } from './service-helpers';
import { A } from './stack';
import { settled } from './still';

const SIZES: readonly ViewportSize[] = [
  { width: 1920, height: 1080 },
  { width: 1280, height: 900 },
  { width: 820, height: 1180 },
  { width: 390, height: 844 },
];
const BANK = '/expense/bank';
const TABLE = 'expense-bank-charges-table';
const MARK = 'expense/e2e-bank/';
const INVOICE = 'factura-gestoria-e2e.pdf';
const turnedOn: string[] = [];

test.describe.configure({ mode: 'serial' });

/** A statement as a Spanish bank writes it: its own lines above the header as they are (a title without separators,
 *  the holder with one, a blank line), the operation and the value date, signed amounts with a decimal comma and the
 *  balance. */
const STATEMENT = [
  'Extracto de la cuenta',
  'Titular;BAR PRUEBA E2E SL',
  '',
  'Fecha operación;Fecha valor;Concepto;Importe;Saldo',
  '03/10/2026;03/10/2026;RECIBO IBERDROLA CLIENTES SAU;-121,00;4.879,00',
  '06/10/2026;06/10/2026;COMPRA TARJ. MAKRO CASH CARRY;-45,90;4.833,10',
  '10/10/2026;10/10/2026;COMISION MANTENIMIENTO;-9,00;4.824,10',
  '15/10/2026;15/10/2026;TRANSFERENCIA RECIBIDA CLIENTE;500,00;5.324,10',
  '20/10/2026;21/10/2026;RECIBO GESTORIA RUIZ;-60,50;5.263,60',
  '24/10/2026;24/10/2026;COMPRA CLOUD HOSTING;-10,32;5.253,28',
  '28/10/2026;28/10/2026;NOMINA OCTUBRE;-1.200,00;4.053,28',
].join('\n');

function wipe(): void {
  psql(`delete from expense_bankchargerejection; delete from expense_bankcharge; delete from expense_bankstatement;
    delete from expense_expense where file_key like '${MARK}%' or file_name = '${INVOICE}';`);
}

function seedExpenses(): void {
  const expense = (supplier: string, total: number, day: string, key: string) => `insert into expense_expense (id, kind,
    status, supplier_name, supplier_tax_id, number, issue_date, total, withholding_amount, category, paid, file_key, file_name,
    file_type, file_size, file_sha256, reading_failure, reading_attempts, created_at, updated_at) values (gen_random_uuid(),
    'invoice', 'to_review', '${supplier}', '', 'E2E-${key}', date '${day}', ${total}, 0, '', false, '${MARK}${key}.pdf',
    '${key}.pdf', 'application/pdf', 1000, md5('${MARK}${key}a') || md5('${MARK}${key}b'), '', 1, now(), now());`;
  psql([
    expense('Iberdrola Clientes', 12100, '2026-09-30', 'luz'),
    expense('Makro Cash & Carry', 4590, '2026-10-06', 'makro'),
    // Billed in dollars and charged in euros: its amount never matches the charge's.
    expense('Cloud Hosting LLC', 1085, '2026-10-23', 'hosting'),
  ].join('\n'));
}

const chargeId = (description: string): string =>
  psql(`select id from expense_bankcharge where description = '${description}'`).trim();

test.beforeAll(async ({ browser }) => {
  const { context } = await hostPage(browser, A, { next: '/expense/dashboard' });
  await turnOnMissing(context, A, ['invoice', 'expense'], turnedOn);
  await context.close();
  wipe();
  seedExpenses();
});

test.afterAll(async ({ browser }) => {
  wipe();
  const { context } = await hostPage(browser, A);
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

async function snapAtSizes(page: Page, name: string, sizes: readonly ViewportSize[] = SIZES): Promise<void> {
  for (const size of sizes) {
    await page.setViewportSize(size);
    await settled(page);
    expect(await horizontalOverflow(page), `${name} ${size.width}`).toBe(0);
    await capture(page, `${name}-${size.width}`);
  }
}

async function chooseFile(page: Page, open: () => Promise<void>, name: string, buffer: Buffer, mimeType: string): Promise<void> {
  const chooser = page.waitForEvent('filechooser');
  await open();
  await (await chooser).setFiles({ name, mimeType, buffer });
}

test('EXPENSE-F20/F21/F22: a CSV statement is read on the device, its charges match the expenses and the missing ones show', async ({ browser }) => {
  test.setTimeout(300_000);
  const { context, page } = await signedInSpanish(browser, SIZES[1], BANK);
  context.setDefaultTimeout(30_000);
  try {
    await expect(shown(page).getByText('Todavía no has subido ningún extracto')).toBeVisible();
    await snapAtSizes(page, 'expense-bank-empty', [SIZES[1], SIZES[3]]);
    await page.setViewportSize(SIZES[1]);
    await chooseFile(page, () => shown(page).getByTestId('bank-upload').click(), 'octubre.csv', Buffer.from(STATEMENT), 'text/csv');
    const summary = page.getByTestId('bank-import-summary');
    await expect(summary).toHaveText('6 cargos, del 3/10/2026 al 28/10/2026');
    await settled(page);
    await capture(page, 'expense-bank-import-1280');
    await page.setViewportSize(SIZES[3]);
    await settled(page);
    await capture(page, 'expense-bank-import-390');
    await page.getByTestId('bank-import-submit').click();
    await expect(page.getByText('Se han añadido 6 cargos.')).toBeVisible();
    const table = shown(page).getByTestId('expense-bank-charges');
    await expect(table.getByText('RECIBO GESTORIA RUIZ')).toBeVisible();
    await expect(table.getByText('COMISION MANTENIMIENTO')).toBeVisible();
    await expect(table.getByText('RECIBO IBERDROLA CLIENTES SAU')).toHaveCount(0);
    expect(psql(`select count(*) from expense_bankcharge where expense_id is not null`).trim()).toBe('2');
    await page.emulateMedia({ colorScheme: 'light' });
    await snapAtSizes(page, 'expense-bank-missing-light');
    await page.emulateMedia({ colorScheme: 'dark' });
    await snapAtSizes(page, 'expense-bank-missing-dark', [SIZES[1], SIZES[3]]);
    await page.emulateMedia({ colorScheme: 'light' });
  } finally {
    await context.close();
  }
});

test('EXPENSE-F28: a charge whose invoice is in Expenses with another amount is linked by hand and pays it', async ({ browser }) => {
  test.setTimeout(300_000);
  const { context, page } = await signedInSpanish(browser, SIZES[1], BANK);
  context.setDefaultTimeout(30_000);
  try {
    const hosting = chargeId('COMPRA CLOUD HOSTING');
    const table = shown(page).getByTestId('expense-bank-charges');
    await expect(table.getByText('COMPRA CLOUD HOSTING')).toBeVisible();
    await rowAction(page, TABLE, hosting, 'link');
    await expect(page.getByTestId('bank-link-charge')).toHaveText('COMPRA CLOUD HOSTING · 24/10/2026 · 10,32 €');
    const option = page.locator('[data-testid^=bank-link-expense-option-]');
    for (const size of SIZES) {
      await page.setViewportSize(size);
      await page.locator('[data-testid=bank-link-expense] input').click();
      await expect(option).toHaveCount(1);
      await expect(option).toContainText('Cloud Hosting LLC E2E-hosting');
      await expect(option).toContainText('23/10/2026 · 10,85 €');
      await settled(page);
      expect(await horizontalOverflow(page), `expense-bank-link ${size.width}`).toBe(0);
      await capture(page, `expense-bank-link-${size.width}`);
      if (size !== SIZES.at(-1)) await page.keyboard.press('Escape');
    }
    await option.click();
    await page.getByTestId('bank-link-submit').click();
    await expect(page.getByText('Cargo vinculado con su gasto.')).toBeVisible();
    expect(psql(`select matched_by_hand from expense_bankcharge where id = '${hosting}'`).trim()).toBe('t');
    expect(psql(`select paid from expense_expense where file_key = '${MARK}hosting.pdf'`).trim()).toBe('t');
    await page.setViewportSize(SIZES[1]);
    await filterBy(page, TABLE, 'status', 'Con factura');
    await expect(table.getByTestId('bank-charge-difference')).toHaveText('Diferencia: -0,53 €');
    await snapAtSizes(page, 'expense-bank-link-matched');
  } finally {
    await context.close();
  }
});

test('EXPENSE-F29: the Dashboard says how many charges of the month have no invoice, and the difference of the linked one', async ({ browser }) => {
  test.setTimeout(300_000);
  const { context, page } = await signedInSpanish(browser, SIZES[1], '/expense/dashboard?period=2026-10');
  context.setDefaultTimeout(30_000);
  try {
    const card = shown(page).getByTestId('expense-stat-bank');
    await expect(card).toHaveAttribute('data-state', 'ready');
    await expect(card).toContainText('Cargos sin factura');
    await expect(card).toContainText('3');
    await expect(card).toContainText('1.269,50 € en total');
    await expect(card).toContainText('Diferencia en vinculados: -0,53 €');
    await snapAtSizes(page, 'expense-panel-bank');
    await page.setViewportSize(SIZES[1]);
    await card.click();
    await expect(page).toHaveURL(/\/expense\/bank\?date_from=2026-10-01&date_to=2026-10-31/);
    const table = shown(page).getByTestId('expense-bank-charges');
    await expect(table.getByText('NOMINA OCTUBRE')).toBeVisible();
    await expect(table.getByText('COMPRA CLOUD HOSTING')).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test('EXPENSE-F24/F23: a fee and a payroll need no invoice, and the missing invoice is uploaded from its charge', async ({ browser }) => {
  test.setTimeout(300_000);
  const { context, page } = await signedInSpanish(browser, SIZES[1], BANK);
  context.setDefaultTimeout(30_000);
  try {
    const table = shown(page).getByTestId('expense-bank-charges');
    await expect(table.getByText('COMISION MANTENIMIENTO')).toBeVisible();
    await rowAction(page, TABLE, chargeId('COMISION MANTENIMIENTO'), 'not_needed');
    await rowAction(page, TABLE, chargeId('NOMINA OCTUBRE'), 'not_needed');
    await expect(table.getByText('NOMINA OCTUBRE')).toHaveCount(0);
    expect(psql(`select count(*) from expense_bankcharge where no_invoice_needed`).trim()).toBe('2');

    const pdf = await documentPdf(context, INVOICE);
    await chooseFile(page, () => rowAction(page, TABLE, chargeId('RECIBO GESTORIA RUIZ'), 'upload_invoice'), INVOICE, pdf, 'application/pdf');
    await expect(page.getByText('Factura subida: se está leyendo.')).toBeVisible();
    await expect(table.getByText('No falta ninguna factura')).toBeVisible();
    expect(psql(`select count(*) from expense_expense where file_name = '${INVOICE}' and status = 'reading'`).trim()).toBe('1');
    await filterBy(page, TABLE, 'status', 'Con factura');
    await expect(table.getByText('RECIBO GESTORIA RUIZ')).toBeVisible();
    await expect(table.getByText('Iberdrola Clientes E2E-luz')).toBeVisible();
    await snapAtSizes(page, 'expense-bank-matched', [SIZES[0], SIZES[1], SIZES[3]]);
  } finally {
    await context.close();
  }
});

test('EXPENSE-F25/F26: a wrong match is let go, and a statement uploaded by mistake is deleted with its charges', async ({ browser }) => {
  test.setTimeout(300_000);
  const { context, page } = await signedInSpanish(browser, SIZES[1], BANK);
  context.setDefaultTimeout(30_000);
  try {
    const makro = chargeId('COMPRA TARJ. MAKRO CASH CARRY');
    psql(`update expense_bankcharge set no_invoice_needed = false where description = 'NOMINA OCTUBRE'`);
    await page.reload();
    await expect(shown(page).getByTestId('expense-bank-charges').getByText('NOMINA OCTUBRE')).toBeVisible();
    await shown(page).getByTestId('bank-view-statements').click();
    const statements = shown(page).getByTestId('expense-bank-statements');
    await expect(statements.getByText('octubre.csv')).toBeVisible();
    await snapAtSizes(page, 'expense-bank-statements');
    await page.setViewportSize(SIZES[1]);
    await statements.locator('[data-testid="expense-bank-statements-table-row"] th').first().click();
    await expect(shown(page).getByTestId('expense-bank-charges').getByText('COMPRA TARJ. MAKRO CASH CARRY')).toBeVisible();
    await rowAction(page, TABLE, makro, 'unmatch');
    await expect.poll(() => psql(`select expense_id is null from expense_bankcharge where id = '${makro}'`).trim()).toBe('t');
    expect(psql(`select count(*) from expense_bankchargerejection where charge_id = '${makro}'`).trim()).toBe('1');
    await snapAtSizes(page, 'expense-bank-statement-charges', [SIZES[1], SIZES[3]]);

    await page.setViewportSize(SIZES[1]);
    await shown(page).getByTestId('bank-view-statements').click();
    // The charges of the statement were a filter of the charges list: it stays behind with that list.
    await expect(page).toHaveURL(/\/expense\/bank\?view=statements$/);
    const statement = psql(`select id from expense_bankstatement`).trim();
    await rowAction(page, 'expense-bank-statements-table', statement, 'delete');
    const confirm = page.locator('.ep-confirm-dialog').last();
    await expect(confirm).toContainText('¿Borrar este extracto y sus cargos?');
    await settled(page);
    await capture(page, 'expense-bank-delete-1280');
    await confirm.getByRole('button', { name: 'Borrar' }).click();
    await expect(page.getByText('Extracto borrado.')).toBeVisible();
    await expect(shown(page).getByText('Todavía no has subido ningún extracto')).toBeVisible();
    expect(psql(`select count(*) from expense_bankcharge`).trim()).toBe('0');
    expect(psql(`select count(*) from expense_expense where file_key like '${MARK}%'`).trim()).toBe('3');
  } finally {
    await context.close();
  }
});

test('EXPENSE-F27: a statement in PDF waits to be read and then says why it could not be', async ({ browser }) => {
  test.setTimeout(300_000);
  const { context, page } = await signedInSpanish(browser, SIZES[1], BANK);
  context.setDefaultTimeout(30_000);
  try {
    const name = 'extracto-noviembre.pdf';
    const pdf = await documentPdf(context, name);
    await chooseFile(page, () => shown(page).getByTestId('bank-upload').click(), name, pdf, 'application/pdf');
    await expect(page.getByText('Extracto subido: se está leyendo.')).toBeVisible();
    const statements = shown(page).getByTestId('expense-bank-statements');
    await expect(statements.getByText(name)).toBeVisible();
    await expect(statements.getByText('Leyendo')).toBeVisible();
    await snapAtSizes(page, 'expense-bank-reading', [SIZES[1], SIZES[3]]);
    psql(`update expense_bankstatement set status = 'not_read', reading_failure = 'cut', resume_at = null where file_name = '${name}'`);
    await page.setViewportSize(SIZES[1]);
    await page.reload();
    await shown(page).getByTestId('bank-view-statements').click();
    await expect(shown(page).getByTestId('expense-bank-statements').getByText('No leído')).toBeVisible();
    await expect(shown(page).getByText('la lectura llegó cortada; súbelo por partes o en Excel')).toBeVisible();
    await snapAtSizes(page, 'expense-bank-not-read', [SIZES[0], SIZES[1], SIZES[3]]);
  } finally {
    await context.close();
  }
});

test('EXPENSE-F20/F27: with the list of statements open, a statement dropped on the list or on the top bar is taken', async ({ browser }) => {
  test.setTimeout(300_000);
  const { context, page } = await signedInSpanish(browser, SIZES[1], `${BANK}?view=statements`);
  context.setDefaultTimeout(30_000);
  const notice = page.getByTestId('expense-bank-statements-table-file-drop');
  const name = 'extracto-soltado.pdf';
  try {
    const statements = shown(page).getByTestId('expense-bank-statements');
    const list = statements.locator('.data-table');
    await expect(list).toBeVisible();
    const drops = await watchDrops(page);
    const pdf = { name, buffer: await documentPdf(context, name) };
    const dragged = await dragFiles(page, [pdf], await middleOf(list));
    await expect(notice).toContainText('Suelta aquí el extracto del banco para importarlo');
    await expect(notice).toContainText('Excel (.xlsx), CSV, PDF o una foto');
    await snapAtSizes(page, 'expense-bank-statements-dragging', [SIZES[2], SIZES[1]]);
    await dragged.drop();
    await expect(page.getByText('Extracto subido: se está leyendo.')).toBeVisible();
    await expect(notice).toHaveCount(0);
    await expect(statements.getByTestId('expense-bank-statements-table-row').filter({ hasText: name })).toContainText('Leyendo');

    const csv = { name: 'soltado.csv', buffer: Buffer.from(STATEMENT) };
    await (await dragFiles(page, [csv], await middleOf(shown(page).locator('ion-header')))).drop();
    await expect(page.getByTestId('bank-import-summary')).toHaveText('6 cargos, del 3/10/2026 al 28/10/2026');
    expect((await drops()).every((event) => event.taken)).toBe(true);
  } finally {
    await context.close();
  }
});

test('EXPENSE-F01/F27: a PDF over 25 MB says what a file may weigh and is not sent, in Expenses and in Statements', async ({ browser }) => {
  test.setTimeout(300_000);
  // On disk: the browser opens it there, while a buffer this heavy would travel to it whole at every pick.
  const folder = mkdtempSync(join(tmpdir(), 'expense-heavy-'));
  const heavy = join(folder, 'grande-26mb.pdf');
  writeFileSync(heavy, Buffer.alloc(27_298_820, '%PDF-1.4\n'));
  const { context, page } = await signedInSpanish(browser, SIZES[1], '/expense/expenses?period=all');
  context.setDefaultTimeout(30_000);
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/upload')) sent.push(request.url());
  });
  try {
    await expect(shown(page).locator('.data-table')).toBeVisible();
    await shown(page).getByTestId('expense-file-input').setInputFiles(heavy);
    await expect(shown(page).getByText('No se pudo subir grande-26mb.pdf')).toBeVisible();
    await expect(shown(page).getByText('El archivo pasa de 25 MB')).toBeVisible();
    await snapAtSizes(page, 'expense-heavy-file', [SIZES[1], SIZES[2], SIZES[3]]);
    await page.goto(new URL(BANK, page.url()).href);
    const chooser = page.waitForEvent('filechooser');
    await shown(page).getByTestId('bank-upload').click();
    await (await chooser).setFiles(heavy);
    await expect(page.getByText('El archivo pasa de 25 MB')).toBeVisible();
    expect(sent).toEqual([]);
  } finally {
    await context.close();
    rmSync(folder, { recursive: true, force: true });
  }
});
