// flow: TAX-F03 — on a tablet held upright (820×1180), in Spanish, Taxes › Rules cut the headers «Vigente desde» and
// «Vigente hasta» to «Vigente de…» and «Vigente ha…»: a header held its label on one line however narrow its column
// was. A header now reads whole at the three sizes, in Spanish and in English, with no column given up for it.
import { type Page, test } from '@playwright/test';

import { capture, record } from './captures';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { ownerPage } from './service-helpers';
import { untilStill } from './still';
import { expectWhole, steady } from './table-columns';

const KEY = 'FIX-UI-DATATABLE-HEADER-WHOLE';
const RULES = '/tax/rules';
const SIZES = [
  { label: '1440', width: 1440, height: 900 },
  { label: '820', width: 820, height: 1180 },
  { label: '375', width: 375, height: 667 },
] as const;
const DATES = { es: ['Vigente desde', 'Vigente hasta'], en: ['Valid from', 'Valid to'] } as const;

async function rulesTable(page: Page) {
  const view = shown(page);
  await view.locator('[data-testid=tax-rules-row]').first().waitFor();
  await untilStill(page);
  return view.locator('.data-table').first();
}

for (const lang of ['es', 'en'] as const) {
  for (const size of SIZES) {
    test(`UI DataTable header whole (${lang}, ${size.label}): every header of Taxes › Rules reads whole`, async ({ browser }) => {
      const viewport = { width: size.width, height: size.height };
      const { context, page } = lang === 'es' ? await signedInSpanish(browser, viewport, RULES) : await ownerPage(browser, RULES, viewport);
      try {
        const seen = await steady(await rulesTable(page));
        record(`${KEY}-${lang}-${size.label}`, seen);
        expectWhole(seen, size.width === 375 ? [] : [...DATES[lang]]);
        await capture(page, `${KEY}-${lang}-${size.label}`);
        if (lang === 'es') await saveSessionForTheSweep(context);
      } finally {
        await context.close();
      }
    });
  }
}
