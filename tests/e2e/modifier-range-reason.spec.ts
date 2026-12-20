// flow: MODIFIER-F02, MODIFIER-F03 — hub#3910
// The minimum and the maximum of a group are judged together, in Chrome on hub `a`. «New group» with a minimum of 2 and
// a maximum of 1 is refused under «Maximum», and lowering the minimum to 1 takes that reason away before «Create» makes
// the group. Editing, a minimum raised above the maximum is refused under «Minimum», and
// raising the maximum takes it away. The window with the reason, and once corrected, in the three sizes.
// Its data are named `E2E Mod Range …` and `afterAll` deletes exactly them.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { afterADoubleTap } from './click-landing';
import { api } from './hub-api';
import { login } from './login';
import { horizontalOverflow, shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { rowAction } from './service-helpers';
import { A } from './stack';

const STAMP = Date.now().toString(36).toUpperCase();
const named = (what: string) => `E2E Mod Range ${what} ${STAMP}`;
const BELOW = 'The maximum cannot be below the minimum (0 = no ceiling).';

const cleanUp = () => psql("delete from modifier_modifiergroup where name like 'E2E Mod Range %'");
test.beforeAll(cleanUp);
test.afterAll(cleanUp);

const dialog = (page: Page): Locator => page.locator('ion-modal[data-testid=modifier-group-form]');
const field = (form: Locator, name: string): Locator => form.locator(`[data-testid=modifier-group-form-${name}]`);

/** Types into a field as a person does, then leaves it. */
async function fill(form: Locator, name: string, value: string): Promise<void> {
  const input = field(form, name).locator('input').first();
  await input.fill(value);
  await input.blur();
}

/** Modifiers, searched for this run's groups. */
async function openGroups(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, `/modifier/groups?search=${STAMP}`);
  await expect(shown(page).locator('[data-testid=modifier-groups-search] input')).toHaveValue(STAMP);
}

/** The window in the three sizes, as `key`, never with a horizontal scroll. */
async function shoot(page: Page, key: string, ready: () => Promise<void>): Promise<void> {
  for (const size of THREE_SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await ready();
    await expect.poll(() => horizontalOverflow(page), { message: `no horizontal scroll at ${size.label}` }).toBeLessThanOrEqual(0);
    await capture(page, `APP-MODIFIER-range-${key}-${size.label}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

test('MODIFIER-F02: correcting the minimum takes away «below the minimum» under Maximum, and the group is created', async ({ page, context }) => {
  await openGroups(page);
  await shown(page).locator('[data-testid=modifier-groups-add]').click();
  const form = dialog(page);
  await expect(form).toBeVisible();
  await fill(form, 'name', named('Sauces'));
  await fill(form, 'min_choices', '2');
  await fill(form, 'max_choices', '1');
  await form.locator('[data-testid=modifier-group-form-submit]').click();
  await expect(field(form, 'max_choices')).toHaveClass(/ion-invalid/);
  await expect(form).toContainText(BELOW);
  await shoot(page, 'refused', () => expect(form).toContainText(BELOW));

  await fill(form, 'min_choices', '1');

  await expect(field(form, 'max_choices')).not.toHaveClass(/ion-invalid/);
  await expect(form).not.toContainText(BELOW);
  await shoot(page, 'corrected', () => expect(form).not.toContainText(BELOW));
  await form.locator('[data-testid=modifier-group-form-submit]').click();
  await expect(form).toBeHidden();
  const made = await api<{ min_choices: number; max_choices: number }>(
    context,
    A,
    'GET',
    `/modifier/groups/detail?group=${encodeURIComponent(named('Sauces'))}`,
  );
  expect([made.status, made.data.min_choices, made.data.max_choices]).toEqual([200, 1, 1]);
});

test('MODIFIER-F03: editing, raising the maximum takes away «below the minimum» under Minimum', async ({ page, context }) => {
  await login(page, A, '/modifier/groups');
  const group = await api<{ id: string }>(context, A, 'POST', '/modifier/groups', { name: named('Extras'), min_choices: 1, max_choices: 2 });
  expect(group.status).toBe(201);
  await openGroups(page);
  await rowAction(page, 'modifier-groups', group.data.id, 'edit');
  const form = dialog(page);
  await expect(form).toBeVisible();
  await fill(form, 'min_choices', '3');
  await form.locator('[data-testid=modifier-group-form-submit]').click();
  await expect(field(form, 'min_choices')).toHaveClass(/ion-invalid/);
  await expect(form).toContainText(BELOW);

  await fill(form, 'max_choices', '3');

  await expect(field(form, 'min_choices')).not.toHaveClass(/ion-invalid/);
  await expect(form).not.toContainText(BELOW);
  // Save is pressed again as a person does, not within the double tap the shell takes as one press.
  await afterADoubleTap(page);
  await form.locator('[data-testid=modifier-group-form-submit]').click();
  await expect(form).toBeHidden();
});
