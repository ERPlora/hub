// flow: BASE-F138 REPORTS-F09
// The platform's own lists use the tools of every list's toolbar against the stack: Employees › Roles, a list the
// browser searches, downloads in Excel, PDF and CSV only the roles its search keeps, and «Analyze» opens a report on
// it while Reports is on. Captures at the three sizes in DT_TOOLBAR_SHOTS (`/tmp/dt-toolbar-hub-shots` by default).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { type Browser, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { downloadFrom, pressPiece } from './list-tools-helpers';
import { localOwner } from './reports-local-auth';
import { A } from './stack';

const SHOTS = process.env.DT_TOOLBAR_SHOTS ?? '/tmp/dt-toolbar-hub-shots';
const SIZES = [
  { width: 390, height: 844 },
  { width: 820, height: 1180 },
  { width: 1280, height: 900 },
] as const;
const turnedOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  mkdirSync(SHOTS, { recursive: true });
  const { context } = await localOwner(browser, SIZES[2]);
  await turnOnMissing(context, A, ['reports'], turnedOn);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  const { context } = await localOwner(browser, SIZES[2]);
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

/** Employees › Roles at `size`, in Spanish, searched for `words` when given. */
async function rolesAt(browser: Browser, size: (typeof SIZES)[number], words = ''): Promise<Page> {
  const { page } = await localOwner(browser, size, { language: 'es' });
  await page.goto(`${A}/employees#roles`);
  await expect(page.locator('[data-testid="roles-row"]:visible').first()).toBeVisible();
  if (words) await page.locator('[data-testid="roles-search"]:visible input').fill(words);
  return page;
}

test('BASE-F138 — Roles searched downloads only the roles its search keeps, in Excel, PDF and CSV', async ({ browser }) => {
  for (const size of SIZES) {
    const page = await rolesAt(browser, size, 'propie');
    await expect(page.locator('[data-testid="roles-row"]:visible')).toHaveCount(1);
    writeFileSync(join(SHOTS, `roles-searched-${size.width}.png`), await capture(page, `platform-list-tools-roles-${size.width}`));
    if (size.width !== SIZES[2].width) {
      await page.context().close();
      continue;
    }
    for (const format of ['xlsx', 'pdf', 'csv'] as const) {
      const answered = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/lists/export');
      const downloaded = downloadFrom(page, 'roles', format);
      const response = await answered;
      expect(response.status()).toBe(200);
      expect(JSON.parse(new URL(response.url()).searchParams.get('params') ?? '{}')).toEqual({ search: 'propie' });
      const path = join(SHOTS, `roles.${format}`);
      await (await downloaded).saveAs(path);
      const bytes = readFileSync(path);
      if (format === 'xlsx') expect(bytes.subarray(0, 2).toString()).toBe('PK');
      if (format === 'pdf') expect(bytes.subarray(0, 4).toString()).toBe('%PDF');
      if (format === 'csv') {
        const lines = bytes.toString('utf8').replace(/^﻿/, '').trim().split('\n');
        expect(lines).toHaveLength(2);
        expect(lines[1]).toContain('Propietario');
        expect(lines[1]).toContain('Básico');
      }
    }
    await page.context().close();
  }
});

test('REPORTS-F09 — «Analyze» on Roles opens a report on that list', async ({ browser }) => {
  const page = await rolesAt(browser, SIZES[2]);
  try {
    const created = page.waitForRequest((request) => request.method() === 'POST' && new URL(request.url()).pathname === '/api/reports/reports');
    await pressPiece(page, 'roles', 'Analizar');
    const body = (await created).postDataJSON() as { sources: { key: string }[] };
    expect(body.sources[0]).toMatchObject({ key: 'base.role.list' });
    await expect(page).toHaveURL(/\/reports\/reports\/[0-9a-f-]+$/);
  } finally {
    await page.context().close();
  }
});
