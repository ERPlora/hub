// @vitest-environment node
// Guardrail of the texts written in several lines (hub#4420): what somebody writes with line breaks in a box of
// several lines (the confirmation of a booking, a product's description, the note of an order) is read with those same
// line breaks. HTML joins them unless the element says otherwise, so every place that paints one of those texts carries
// `written-lines` (base/frontend/written-lines.css) or a rule of its own that keeps them. The A4 document of an invoice is
// not read here: its rows are tested on the printed PDF.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { HUB_DIR } from './__tests__/frontend-files';
import { joinedLinesInTheHub, screens } from './__tests__/written-lines';

/** Painted joined on purpose, or never written in several lines, by what is painted, with why. */
const ON_PURPOSE: Readonly<Record<string, string>> = {
  // Why a row of an import was left out, said by the server in one sentence.
  "apps/customer/frontend/components/ImportReport.vue: $t('customer.importCsv.failedBlock', { from: block.from, to: block.to, reason: block.reason })": 'the server says it',
  "apps/inventory/frontend/components/ImportPreviewModal.vue: $t('inventory.import.lineReason', { line: row.line, reason: row.reason })": 'the server says it',
  "apps/inventory/frontend/components/ImportReportModal.vue: $t('inventory.import.failedLine', { line: row.line, key: row.key || '—', reason: row.reason })": 'the server says it',
  'base/frontend/components/data/ImportReport.vue: app.reason': 'the server says it',
  // The Hub's own words, or a developer's: nobody of the business writes them.
  'apps/flow/frontend/components/RecipeShelf.vue: recipe.description': 'a recipe of the Hub',
  'apps/flow/frontend/components/RecipeShelf.vue: grant.reason': 'a recipe of the Hub',
  'apps/inventory/frontend/pages/DashboardPage.vue: <KpiTile :note="kpi.note">': 'a figure of the Hub',
  'apps/redsys/frontend/components/PaymentDetailModal.vue: $t(`redsys.payments.refund.reasons.${refund.reason}`)': 'the key of a message',
  'apps/verifactu/frontend/components/RepresentationGrant.vue: grant.reason': 'ERPlora says it when it reviews the document',
  "apps/verifactu/frontend/components/RepresentationGrant.vue: step.reason ? `: ${step.reason}` : ''": 'ERPlora says it when it reviews the document',
  'base/frontend/components/BlueprintCard.vue: item.description': 'a template of the Hub',
  'base/frontend/components/SetupChecklist.vue: item.description': 'a step of the Hub',
  'base/frontend/components/WidgetPanel.vue: entry.description': 'a panel of the Hub',
  'base/frontend/pages/ApiDocsPage.vue: route.description || route.summary': 'the documentation of the API',
  'base/frontend/pages/ApiDocsPage.vue: parameter.description': 'the documentation of the API',
  // Invoices: a figure's detail, the products of a receipt by their name and the rows the assistant proposes, which
  // are written on the sheet, line by line, once accepted.
  'apps/invoice/frontend/components/DocumentFacts.vue: line.note': 'a detail of the Hub',
  'apps/invoice/frontend/components/PaperLines.vue: row.description': 'the name of a product',
  'apps/invoice/frontend/components/SheetLineRow.vue: line.description': 'a row not accepted yet',
};

const read = (...path: string[]): string => readFileSync(join(HUB_DIR, ...path), 'utf8');

describe('a text written in several lines is read in those lines', () => {
  const found = joinedLinesInTheHub();

  it('reads every screen of base and of the apps', () => {
    expect(screens().length).toBeGreaterThan(500);
  });

  it('no screen joins the lines of one but those listed on purpose', () => {
    expect(found.filter((finding) => !(finding in ON_PURPOSE))).toEqual([]);
  });

  it('every one listed on purpose is still in the tree: a fixed one leaves the list', () => {
    expect(Object.keys(ON_PURPOSE).filter((finding) => !found.includes(finding))).toEqual([]);
  });

  it('the shared class keeps them, and the hub loads it', () => {
    expect(read('base', 'frontend', 'written-lines.css')).toMatch(/\.written-lines\s*\{\s*white-space:\s*pre-line;/);
    expect(read('frontend', 'main.ts')).toContain("import '../base/frontend/written-lines.css';");
  });

  it('nor does the public website, whose pages have a stylesheet of their own', () => {
    const templates = join('apps', 'website', 'templates', 'website');
    const painted = readdirSync(join(HUB_DIR, templates), { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.html'))
      .flatMap((file) => [...read(templates, file).matchAll(/<(\w+)([^<>]*)>\{\{\s*[\w.]+\.description\s*\}\}<\/\1>/g)]);
    expect(painted.length).toBeGreaterThan(0);
    expect(painted.filter(([, , attributes]) => !/class="[^"]*\bws-lines\b/.test(attributes))).toEqual([]);
    expect(read('apps', 'website', 'frontend', 'public', 'site.css')).toMatch(/\.ws-lines\s*\{\s*white-space:\s*pre-line;/);
  });
});
