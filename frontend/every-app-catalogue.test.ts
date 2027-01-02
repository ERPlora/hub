// The checks every app's catalogues share (base/frontend/__tests__/app-catalogues.ts), run once for all of them in
// their strictest form: same placeholders and plural forms in both languages, and every key the app's sources name.
// What only one app asks for (the words of its screens) stays in its own `locale.test.ts`.
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { appCatalogues, sharedCatalogueChecks } from '../base/frontend/__tests__/app-catalogues';

const HUB = join(dirname(fileURLToPath(import.meta.url)), '..');

const ENGLISH = import.meta.glob<object>('../apps/*/frontend/locale/en.json', { eager: true, import: 'default' });
const SPANISH = import.meta.glob<object>('../apps/*/frontend/locale/es.json', { eager: true, import: 'default' });

/** The sales figures that keep the trade's English word «ticket» (the average ticket, and the tickets it averages). */
const TICKET_FIGURES: Readonly<Record<string, readonly string[]>> = {
  flow: ['flow.fields.avg_ticket', 'flow.fields.tickets'],
  invoice: ['invoice.revenue.tickets', 'invoice.revenue.report.average'],
  sale: ['sale.sales.kpis.tickets', 'sale.sales.kpis.avgTicket'],
};

const APPS = Object.entries(ENGLISH).map(([file, en]) => {
  const app = file.split('/')[2];
  return { app, catalogues: appCatalogues(app, en, SPANISH[file.replace(/en\.json$/, 'es.json')]) };
});

it('reads the English and the Spanish catalogue of every app that has one', () => {
  const onDisk = readdirSync(join(HUB, 'apps')).filter((app) => existsSync(join(HUB, 'apps', app, 'frontend', 'locale', 'en.json')));
  expect(APPS.map(({ app }) => app).sort()).toEqual(onDisk.sort());
  expect(APPS.every(({ catalogues }) => catalogues.es !== undefined)).toBe(true);
  expect(onDisk.length).toBeGreaterThan(30);
});

for (const { app, catalogues } of APPS) {
  describe(`${app} catalogues (en source + es)`, () => {
    for (const [title, check] of sharedCatalogueChecks({ placeholders: 'and plural forms', ticketFigures: TICKET_FIGURES[app] })) {
      it(title, () => check(catalogues));
    }
  });
}
