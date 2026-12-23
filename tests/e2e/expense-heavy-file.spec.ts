// EXPENSE-F01, EXPENSE-F27: a PDF over the 25 MB a document may weigh is refused with that limit, and never sent, in the
// list of Expenses and in the bank statements; at three sizes.
import { expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { hostPage, signedInSpanish } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { A } from './stack';
import { settled } from './still';

const SIZES = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
] as const;
const TOO_LARGE = 'El archivo pasa de 25 MB';
const HEAVY = { name: 'grande-26mb.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(27_298_820, '%PDF-1.4\n') };
const turnedOn: string[] = [];

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  const { context } = await hostPage(browser, A, { next: '/expense/dashboard' });
  await turnOnMissing(context, A, ['invoice', 'expense'], turnedOn);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  const { context } = await hostPage(browser, A);
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

async function snap(page: Page, name: string): Promise<void> {
  await settled(page);
  expect(await horizontalOverflow(page), name).toBe(0);
  await capture(page, name);
}

/** The addresses of the uploads the page sends from now on. */
function uploadsOf(page: Page): string[] {
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/upload')) sent.push(request.url());
  });
  return sent;
}

test('EXPENSE-F01/F27: a PDF over 25 MB says what a file may weigh and is not sent, at three sizes', async ({ browser }) => {
  test.setTimeout(300_000);
  for (const size of SIZES) {
    const { context, page } = await signedInSpanish(browser, size, '/expense/expenses?period=all');
    context.setDefaultTimeout(30_000);
    try {
      await page.emulateMedia({ colorScheme: 'light' });
      const sent = uploadsOf(page);
      await expect(shown(page).locator('.data-table')).toBeVisible();
      await shown(page).getByTestId('expense-file-input').setInputFiles(HEAVY);
      await expect(shown(page).getByText(`No se pudo subir ${HEAVY.name}`)).toBeVisible();
      await expect(shown(page).getByText(TOO_LARGE)).toBeVisible();
      await snap(page, `expense-heavy-file-${size.width}x${size.height}`);

      await page.goto(new URL('/expense/bank', page.url()).href);
      const chooser = page.waitForEvent('filechooser');
      await shown(page).getByTestId('bank-upload').click();
      await (await chooser).setFiles(HEAVY);
      await expect(page.getByText(TOO_LARGE)).toBeVisible();
      await capture(page, `expense-heavy-statement-${size.width}x${size.height}`);
      expect(sent).toEqual([]);
    } finally {
      await context.close();
    }
  }
});
