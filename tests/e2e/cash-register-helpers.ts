// Cash register › Settings, as a spec saves them through the API and walks its drawers.
import { type BrowserContext, expect, type Locator, type Page } from '@playwright/test';

import { api } from './hub-api';
import { shown } from './page-on-view';
import { A } from './stack';
import { dialog } from './inventory-helpers';

export async function settings(context: BrowserContext, values: Record<string, unknown>): Promise<void> {
  const saved = await api(context, A, 'POST', '/cash_register/settings', values);
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
}

/** Settings › Drawers › «Add drawer», `typed` as its name and «Save» pressed: the window and its name field. */
export async function addDrawerNamed(page: Page, typed: string): Promise<{ modal: Locator; name: Locator }> {
  await shown(page).locator('[data-testid=cash-register-registers-heading]').scrollIntoViewIfNeeded();
  await shown(page).locator('[data-testid=cash-register-registers-add]').click();
  const modal = dialog(page, 'cash-register-register');
  const name = modal.locator('[data-testid=cash-register-register-name]');
  await name.locator('input').fill(typed);
  await modal.locator('[data-testid=cash-register-register-submit]').click();
  return { modal, name };
}
