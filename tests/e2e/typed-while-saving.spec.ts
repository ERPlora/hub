// What is typed while a screen saves stays as typed and is still to save (hub#4353). The Hub's answer is held at the
// edge while the person types; the save itself is the real one.
// flow: INVOICE-F21, BASE-F64, EXPENSE-F06, FLOW-F14
import { expect, type Locator, type Page, test } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { capture } from './captures';
import { forgetExpenses } from './expense-helpers';
import { newAutomationIn } from './flow-helpers';
import { fetchWhenFree } from './hub-api';
import { cleanInvoices, issuerNow, restoreIssuer } from './invoice-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { horizontalOverflow, shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { settled } from './still';

const KEY = `typed-while-saving-${Date.now()}`;
const DESKTOP = { width: 1440, height: 900 };

test.describe.configure({ mode: 'serial' });
appsOnForTheFile(['invoice', 'expense', 'flow']);
test.afterAll(() => {
  forgetExpenses([KEY]);
  cleanInvoices();
  psql(`delete from flow_flow where name like '%${KEY}'`);
});

/** The next POST to `path` is saved by the Hub (sent again while the Hub is busy), but its answer waits for `release`;
 *  `saved` ends once the Hub answered. */
async function holdTheAnswer(page: Page, path: string): Promise<{ saved: Promise<void>; release: () => void }> {
  let release = (): void => undefined;
  let answered = (): void => undefined;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const saved = new Promise<void>((resolve) => { answered = resolve; });
  let held = false;
  await page.route(`**/api${path}`, async (route) => {
    if (held || route.request().method() !== 'POST') return route.continue();
    held = true;
    const response = await fetchWhenFree(route);
    answered();
    await gate;
    return route.fulfill({ response });
  });
  return { saved, release };
}

interface SavingScreen {
  path: string;
  /** Where the second save goes, when it is not `path`: what the first one created is updated. */
  updatePath?: string;
  field: Locator;
  save: Locator;
  first: string;
  second: string;
  name: string;
}

/** Types `first`, saves, types `second` before the answer arrives, and expects `second` kept until it is saved too. */
async function typesWhileSaving(page: Page, { path, updatePath = path, field, save, first, second, name }: SavingScreen): Promise<void> {
  const answer = await holdTheAnswer(page, path);
  await field.fill(first);
  await save.click();
  await answer.saved;
  await field.fill(second);
  const arrived = page.waitForResponse((response) => response.url().endsWith(`/api${path}`));
  answer.release();
  await arrived;
  await expect(save).toHaveJSProperty('disabled', false);
  await settled(page);
  await expect(field).toHaveValue(second);
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await settled(page);
    expect(await horizontalOverflow(page), size.label).toBe(0);
    await capture(page, `typed-while-saving-${name}-${size.label}`);
  }
  await page.setViewportSize(DESKTOP);
  const again = page.waitForResponse((response) => response.url().endsWith(`/api${updatePath}`));
  await save.click();
  expect((await again).status()).toBe(200);
  await openWhenFree({ goto: () => page.reload() }, page.url());
  await expect(field).toHaveValue(second);
}

test('INVOICE-F21: the city changed while the issuer is saved stays, and the next «Guardar» saves it', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, DESKTOP, '/invoice/issuer');
  const original = await issuerNow(context);
  try {
    const form = shown(page);
    for (const [hook, value] of [['legal-name', 'e2e Bar Lema SL'], ['tax-id', 'B12345674'], ['address', 'Calle Mayor 10']]) {
      await form.locator(`[data-testid=invoice-issuer-${hook}] input`).fill(value);
    }
    await typesWhileSaving(page, {
      path: '/invoice/issuer',
      field: form.locator('[data-testid=invoice-issuer-city] input'),
      save: form.getByTestId('invoice-issuer-save'),
      first: 'Mad',
      second: 'Madrid centro',
      name: 'issuer',
    });
    await saveSessionForTheSweep(context);
  } finally {
    await restoreIssuer(context, original);
    await context.close();
  }
});

test('BASE-F64: the surname changed while «Mi perfil» is saved stays, and the next save keeps it', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, DESKTOP, '/profile');
  const field = shown(page).locator('[data-testid=profile-last-name] input');
  await expect(shown(page).getByTestId('profile-summary')).toBeVisible();
  const original = await field.inputValue();
  try {
    await typesWhileSaving(page, {
      path: '/me/profile/update',
      field,
      save: shown(page).getByTestId('profile-save'),
      first: 'Lóp',
      second: 'López Vidal',
      name: 'profile',
    });
  } finally {
    await field.fill(original);
    await shown(page).getByTestId('profile-save').click();
    await expect(shown(page).getByTestId('profile-saved')).toBeVisible();
    await context.close();
  }
});

test('EXPENSE-F06: the number changed while an expense is saved stays, and the next «Guardar» saves it', async ({ browser }) => {
  psql(`insert into expense_expense (id, kind, status, supplier_name, supplier_tax_id, number, issue_date, total,
    withholding_amount, category, paid, file_key, file_name, file_type, file_size, file_sha256, reading_failure,
    reading_attempts, created_at, updated_at) values (gen_random_uuid(), 'invoice', 'to_review', 'Papelería Sol', '', '', null, 0, 0,
    '', false, 'e2e/${KEY}.pdf', '${KEY}.pdf', 'application/pdf', 100, md5('${KEY}a') || md5('${KEY}b'), '', 1, now(), now())`);
  const id = psql(`select id from expense_expense where file_key = 'e2e/${KEY}.pdf'`).trim();
  const { context, page } = await signedInSpanish(browser, DESKTOP, `/expense/expenses/${id}`);
  try {
    await typesWhileSaving(page, {
      path: '/expense/expenses/update',
      field: shown(page).locator('[data-testid=expense-form-number] input'),
      save: shown(page).getByTestId('expense-save'),
      first: 'F-1',
      second: 'F-12',
      name: 'expense',
    });
  } finally {
    await context.close();
  }
});

test('FLOW-F14: the name changed while a new automation is created stays in its editor, and the next «Guardar» saves it', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, DESKTOP, '/flow/automations');
  try {
    const editor = await newAutomationIn(page, 'es');
    await typesWhileSaving(page, {
      path: '/flow/flows',
      updatePath: '/flow/flows/update',
      field: editor.locator('[data-testid=flow-editor-name] input'),
      save: editor.getByTestId('flow-editor-save'),
      first: `Aviso ${KEY}`,
      second: `Aviso de la tarde ${KEY}`,
      name: 'automation',
    });
  } finally {
    await context.close();
  }
});
