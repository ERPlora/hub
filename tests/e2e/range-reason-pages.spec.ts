// flow: APPOINTMENT-F16, APPOINTMENT-F19, TABLE-F08
// Two fields the server compares, in Chrome on hub `a`: the reason said under one of them goes as soon as the other is
// corrected. «Block time» from the agenda with «Ends» before «Starts», then «Starts» moved earlier; Appointments ›
// Settings with both calendar hours upside down (the reason under the end hour, not a notice above «Save»), then the
// start hour lowered; Tables › Settings with the red warning before the amber one, then the amber lowered. Each one
// refused and corrected, in the three sizes. Nothing is saved: the settings stay as they were.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { pickTime } from './date-time-fields';
import { saveSessionForTheSweep } from './login';
import { horizontalOverflow, shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { ownerPage } from './service-helpers';
import { A } from './stack';

const NEEDED = ['customer', 'tax', 'staff', 'service', 'schedule', 'appointment', 'sale', 'table'];
const turnedOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  const { context } = await ownerPage(browser, '/');
  try {
    await turnOnMissing(context, A, NEEDED, turnedOn);
    await saveSessionForTheSweep(context);
  } finally {
    await context.close();
  }
});

test.afterAll(async ({ browser }) => {
  const { context } = await ownerPage(browser, '/');
  await turnOffTurnedOn(context, A, turnedOn).finally(() => context.close());
});

/** `where` refused and corrected, as `key`, in the three sizes, never with a horizontal scroll. */
async function shoot(page: Page, key: string, ready: () => Promise<void>): Promise<void> {
  for (const size of THREE_SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await ready();
    await expect.poll(() => horizontalOverflow(page), { message: `no horizontal scroll at ${size.label}` }).toBeLessThanOrEqual(0);
    await capture(page, `RANGE-REASON-${key}-${size.label}`, { animations: 'disabled' });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

/** Types `value` into the number field `field` of a settings page, as a person does. */
async function type(field: Locator, value: string): Promise<void> {
  await field.locator('input').fill(value);
}

test('APPOINTMENT-F16: «the end before the start» under Ends goes when Starts is moved earlier', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  try {
    await shown(page).locator('[data-testid=appointment-toolbar-view-staff]').click();
    await shown(page).locator('[data-testid=appointment-agenda-block]').click();
    const dialog = page.locator('ion-modal[data-testid=appointment-block]');
    await expect(dialog).toBeVisible();
    const starts = dialog.locator('[data-testid=appointment-block-start]');
    const ends = dialog.locator('[data-testid=appointment-block-end]');
    await pickTime(page, starts, '11:00');
    await pickTime(page, ends, '10:00');
    await dialog.locator('[data-testid=appointment-block-submit]').click();
    await expect(ends).toHaveClass(/ion-invalid/);
    await expect(ends.locator('.error-text')).toHaveText('The end cannot be before the start.');
    await shoot(page, 'block-refused', () => expect(ends).toHaveClass(/ion-invalid/));

    await pickTime(page, starts, '09:30');

    await expect(ends).not.toHaveClass(/ion-invalid/);
    await expect(ends.locator('.error-text')).toBeHidden();
    await shoot(page, 'block-corrected', () => expect(ends).not.toHaveClass(/ion-invalid/));
  } finally {
    await context.close();
  }
});

test('APPOINTMENT-F19: both calendar hours upside down say why under the end hour, which goes when the start is lowered', async ({ browser }) => {
  const before = psql('select calendar_start_hour, calendar_end_hour from appointment_settings');
  const { context, page } = await ownerPage(browser, '/appointment/settings');
  try {
    const form = shown(page).locator('form[data-testid=appointment-settings]');
    const start = form.locator('[data-testid=appointment-settings-calendar_start_hour]');
    const end = form.locator('[data-testid=appointment-settings-calendar_end_hour]');
    await type(start, '9');
    await type(end, '7');
    await form.locator('[data-testid=appointment-settings-save]').click();
    await expect(end).toHaveClass(/ion-invalid/);
    await expect(end.locator('.error-text')).toHaveText('The calendar has to end after it starts.');
    await expect(form.locator('[data-testid=appointment-settings-save-error]')).toHaveCount(0);
    await shoot(page, 'calendar-refused', () => expect(end).toHaveClass(/ion-invalid/));

    await type(start, '5');

    await expect(end).not.toHaveClass(/ion-invalid/);
    await expect(end.locator('.error-text')).toBeHidden();
    await shoot(page, 'calendar-corrected', () => expect(end).not.toHaveClass(/ion-invalid/));
    expect(psql('select calendar_start_hour, calendar_end_hour from appointment_settings')).toBe(before);
  } finally {
    await context.close();
  }
});

test('TABLE-F08: «the red before the amber» under Red warning goes when the amber is lowered', async ({ browser }) => {
  const before = psql('select timer_warning_minutes, timer_critical_minutes from table_tablesettings');
  const { context, page } = await ownerPage(browser, '/table/settings');
  try {
    const form = shown(page).locator('form[data-testid=table-settings]');
    const amber = form.locator('[data-testid=table-settings-timer_warning_minutes]');
    const red = form.locator('[data-testid=table-settings-timer_critical_minutes]');
    await type(amber, '45');
    await type(red, '30');
    await form.locator('[data-testid=table-settings-save]').click();
    await expect(red).toHaveClass(/ion-invalid/);
    await expect(red.locator('.error-text')).toHaveText('The red warning cannot come before the amber one.');
    await shoot(page, 'table-refused', () => expect(red).toHaveClass(/ion-invalid/));

    await type(amber, '20');

    await expect(red).not.toHaveClass(/ion-invalid/);
    await expect(red.locator('.error-text')).toBeHidden();
    await shoot(page, 'table-corrected', () => expect(red).not.toHaveClass(/ion-invalid/));
    expect(psql('select timer_warning_minutes, timer_critical_minutes from table_tablesettings')).toBe(before);
  } finally {
    await context.close();
  }
});
