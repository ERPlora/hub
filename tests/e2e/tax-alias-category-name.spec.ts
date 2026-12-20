// flow: TAX-F13
// Taxes › Aliases names the category of each alias as a person reads it, in the Hub's language, never by its key
// («restaurant.alcohol»): in the table, in its search and in the list downloaded in Excel, CSV and PDF.
import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test';
import readXlsxFile from 'read-excel-file/node';

import { api } from './hub-api';
import { readPdf } from './invoice-helpers';
import { downloadFrom } from './list-tools-helpers';
import { listFile, searchedList } from './list-files';
import { login, signedInSpanish } from './login';
import { A } from './stack';
import { cleanUp, rows, searchFor } from './tax-helpers';

test.afterAll(cleanUp);

const KEY = 'restaurant.alcohol';
const TABLE = 'tax-aliases';
const DESK = { width: 1280, height: 900 };
const LANGUAGES = [
  { lang: 'en', heading: 'Category', name: 'Restaurant — alcohol' },
  { lang: 'es', heading: 'Categoría', name: 'Restauración — alcohol' },
] as const;

/** The aliases' list, signed in as the owner of `a` with the Hub in `lang`. */
async function aliasesIn(page: Page, browser: Browser, lang: string): Promise<{ page: Page; context: BrowserContext }> {
  if (lang === 'es') return signedInSpanish(browser, DESK, '/tax/aliases');
  await page.setViewportSize(DESK);
  await login(page, A, '/tax/aliases');
  return { page, context: page.context() };
}

for (const { lang, heading, name } of LANGUAGES) {
  test(`in ${lang}, an alias's category is its name in the table, in the search and in the downloaded list`, async ({ page: fixture, browser }) => {
    const { page, context } = await aliasesIn(fixture, browser, lang);
    try {
      const alias = `e2e named ${lang} ${Date.now().toString(36)}`;
      expect((await api(context, A, 'POST', '/tax/aliases', { alias, tax_category_key: KEY })).status).toBe(201);

      await searchedList(page, TABLE, alias, 1);
      const row = rows(page, 'aliases').first();
      await expect(row).toContainText(name);
      await expect(row).not.toContainText(KEY);

      const [{ data }] = await readXlsxFile((await listFile(page, TABLE, 'xlsx', `aliases-${lang}`)).bytes);
      const [headings, ...excel] = data;
      expect(excel.map((cells) => cells[headings.indexOf(heading)])).toEqual([name]);
      const csv = (await listFile(page, TABLE, 'csv', `aliases-${lang}`)).bytes.toString('utf8');
      expect(csv).toContain(name);
      expect(csv).not.toContain(KEY);
      const pdf = await readPdf(downloadFrom(page, TABLE, 'pdf'));
      expect(pdf.words).toContain(name);
      expect(pdf.words).not.toContain(KEY);

      await searchFor(page, 'aliases', name);
      await expect(rows(page, 'aliases').filter({ hasText: alias })).toHaveCount(1);
    } finally {
      if (context !== fixture.context()) await context.close();
    }
  });
}

