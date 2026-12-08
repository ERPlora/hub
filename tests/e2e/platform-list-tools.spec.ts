// flow: BASE-F138 REPORTS-F09
// The platform's own lists use the tools of every list's toolbar against the stack: Employees › Roles, a list the
// browser searches, downloads only the roles its search keeps, in the screen's words, and «Analyze» opens a report on
// it while Reports is on. The searched list is captured at the three sizes (`capture`).
import { readFileSync } from 'node:fs';

import { type Browser, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { downloadFrom, pressPiece } from './list-tools-helpers';
import { THREE_SIZES } from './page-on-view';
import { localOwner } from './reports-local-auth';
import { A } from './stack';

/** Employees › Roles at `size`, in Spanish, searched for `words` when given. */
async function rolesAt(browser: Browser, size: { width: number; height: number }, words = ''): Promise<Page> {
  const { page } = await localOwner(browser, size, { language: 'es' });
  await page.goto(`${A}/employees#roles`);
  await expect(page.locator('[data-testid="roles-row"]:visible').first()).toBeVisible();
  if (words) await page.locator('[data-testid="roles-search"]:visible input').fill(words);
  return page;
}

test('BASE-F138 — Roles searched downloads only the roles its search keeps, in the screen’s words', async ({ browser }) => {
  for (const size of THREE_SIZES) {
    const page = await rolesAt(browser, size, 'propie');
    try {
      await expect(page.locator('[data-testid="roles-row"]:visible')).toHaveCount(1);
      await capture(page, `platform-list-tools-roles-${size.label}`);
      const asked = page.waitForRequest((request) => new URL(request.url()).pathname === '/api/lists/export');
      const file = await downloadFrom(page, 'roles', 'csv');
      expect(JSON.parse(new URL((await asked).url()).searchParams.get('params') ?? '{}')).toEqual({ search: 'propie' });
      const [header, ...rows] = readFileSync(await file.path(), 'utf8').replace(/^﻿/, '').trim().split(/\r?\n/);
      expect(header).toContain('Rol');
      expect(rows).toHaveLength(1);
      expect(rows[0]).toContain('Propietario');
      expect(rows[0]).toContain('Básico');
    } finally {
      await page.context().close();
    }
  }
});

test('REPORTS-F09 — «Analyze» on Roles opens a report on that list', async ({ browser }) => {
  const page = await rolesAt(browser, THREE_SIZES[2]);
  const turned: string[] = [];
  try {
    await turnOnMissing(page.context(), A, ['reports'], turned);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Analizar', exact: true })).toBeVisible();
    const created = page.waitForRequest((request) => request.method() === 'POST' && new URL(request.url()).pathname === '/api/reports/reports');
    await pressPiece(page, 'roles', 'Analizar');
    expect(((await created).postDataJSON() as { sources: { key: string }[] }).sources[0]).toMatchObject({ key: 'base.role.list' });
    await expect(page).toHaveURL(/\/reports\/reports\/[0-9a-f-]+$/);
  } finally {
    await turnOffTurnedOn(page.context(), A, turned);
    await page.context().close();
  }
});
