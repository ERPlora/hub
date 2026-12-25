// flow: BASE-F62 BASE-F64 APPOINTMENT-F15 FLOW-F03 SERVICE-F32 WHATSAPP_INBOX-F35
// A control that is saved as soon as it is touched goes back to what the business has when the change cannot be saved:
// Ionic keeps what the person touched, so without connection the screen showed a choice the business did not have.
// Each refusal is captured at the three sizes.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { aMonday, cleanSalonAndCards, openForACut } from './appointment-helpers';
import { capture } from './captures';
import { deleteFlowsNamed, manualFlow } from './flow-helpers';
import { openedRow } from './opened-row';
import { appsOnForTheFile } from './local-owner-apps';
import { login } from './login';
import { chosen, scrolledTo, shown, FLEET_SIZES } from './page-on-view';
import { psql } from './psql';
import { OWNER } from './saas-sign-in';
import { ownerPage, post, rowAction } from './service-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';
import { cleanUp as forgetConversations, e2ePhone, keepPhoto, receive, restorePhoto } from './whatsapp-helpers';

const TAG = 'E2E Rcb';

appsOnForTheFile(['customer', 'staff', 'schedule', 'service', 'appointment', 'flow', 'whatsapp_inbox']);

test.beforeAll(keepPhoto);
test.afterAll(() => {
  cleanSalonAndCards(TAG);
  deleteFlowsNamed(TAG);
  forgetConversations();
  restorePhoto();
});

const isChecked = (toggle: Locator): Promise<boolean> => toggle.evaluate((element) => (element as HTMLElement & { checked: boolean }).checked);

/** Runs `touch` with the connection down; it comes back afterwards, whatever happens. */
async function withoutConnection(context: BrowserContext, touch: () => Promise<void>): Promise<void> {
  await context.setOffline(true);
  try {
    await touch();
  } finally {
    await context.setOffline(false);
  }
}

async function capturedAtEachSize(page: Page, name: string, target: Locator): Promise<void> {
  for (const { width, height } of FLEET_SIZES) {
    await page.setViewportSize({ width, height });
    if (await target.isVisible()) await scrolledTo(target);
    await capture(page, `${name}-${width}x${height}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

test('BASE-F62: «This device» goes back to the saved choice, and takes the change once the connection is back', async ({ page }) => {
  // A fresh entry, so this browser is a device of the business and the card shows its choice.
  await login(page, A, '/settings', OWNER, { fresh: true });
  const group = shown(page).getByTestId('device-mode');
  await expect(group).toBeVisible();
  const saved = await chosen(group);
  const other = saved === 'shared' ? 'personal' : 'shared';
  const option = (mode: unknown) => shown(page).getByTestId(`device-mode-${mode}`);

  await withoutConnection(page.context(), async () => {
    await option(other).click();
    await expect(shown(page).getByTestId('device-mode-error')).toContainText('Could not change this device.');
    await expect(group).toHaveJSProperty('value', saved);
    await expect(option(saved)).toHaveClass(/radio-checked/);
    await expect(option(other)).not.toHaveClass(/radio-checked/);
    await capturedAtEachSize(page, 'BASE-F62-refused', group);
  });

  await option(other).click();
  await expect(option(other)).toHaveClass(/radio-checked/);
  await expect(shown(page).getByTestId('device-mode-error')).toHaveCount(0);
  await option(saved).click();
  await expect(option(saved)).toHaveClass(/radio-checked/);
});

test('BASE-F64: the theme, the palette and the language of «My profile» go back to the saved ones, and the notice says so', async ({ page }) => {
  await login(page, A, '/profile', OWNER);
  const mode = shown(page).getByTestId('profile-mode');
  const modeButton = (value: string) => shown(page).getByTestId(`profile-mode-${value}`);
  /** The mode the theme's buttons say is the chosen one: `system` while the person follows the business. */
  const pressedMode = async (): Promise<string> =>
    ((await mode.locator('button[aria-pressed="true"]').getAttribute('data-testid')) ?? '').replace('profile-mode-', '');
  const language = shown(page).getByTestId('profile-language');
  const palettes = shown(page).locator('[data-testid^=profile-palette-]');
  const marked = () => palettes.evaluateAll((all) => all.map((one) => one.getAttribute('aria-checked')));
  const notice = shown(page).getByTestId('profile-prefs-error');
  const business = shown(page).getByTestId('profile-appearance-business');
  await expect(mode).toBeVisible();
  const followedTheBusiness = await business.evaluate((button) => (button as HTMLIonButtonElement).disabled);
  const saved = { mode: await pressedMode(), language: await chosen(language), palettes: await marked() };
  const otherMode = saved.mode === 'dark' ? 'light' : 'dark';
  const otherLanguage = saved.language === 'es' ? 'English' : 'Español';
  const spoken = await page.locator('html').getAttribute('lang');
  const refusal = spoken === 'es' ? 'No se pudieron guardar tus preferencias' : 'Could not save your preferences';

  await withoutConnection(page.context(), async () => {
    await modeButton(otherMode).click();
    await expect(notice).toContainText(refusal);
    await expect(modeButton(saved.mode)).toHaveAttribute('aria-pressed', 'true');
    await expect(modeButton(otherMode)).toHaveAttribute('aria-pressed', 'false');

    await palettes.nth(saved.palettes[1] === 'true' ? 2 : 1).click();
    await expect(notice).toContainText(refusal);
    expect(await marked()).toEqual(saved.palettes);

    await language.click();
    await page.locator('ion-select-popover ion-radio').filter({ hasText: otherLanguage }).click();
    await expect(page.locator('ion-select-popover')).toHaveCount(0);
    await expect(notice).toContainText(refusal);
    await expect(language).toHaveJSProperty('value', saved.language);
    await expect(page.locator('html')).toHaveAttribute('lang', String(spoken));
    await capturedAtEachSize(page, 'BASE-F64-refused', notice);
  });

  await modeButton(otherMode).click();
  await expect(notice).toHaveCount(0);
  await expect(modeButton(otherMode)).toHaveAttribute('aria-pressed', 'true');
  const restored = page.waitForResponse((response) => response.url().endsWith('/api/me/preferences') && response.ok());
  await (followedTheBusiness ? business : modeButton(saved.mode)).click();
  await restored;
  await expect(modeButton(saved.mode)).toHaveAttribute('aria-pressed', 'true');
});

test('the switches of a repeating appointment, an automation and a professional go back, and so does a conversation’s status', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  try {
    const day = aMonday(1);
    const { service, member } = await openForACut(context, TAG, day);
    const customer = await post<{ id: string }>(context, '/customer/customers', { name: `${TAG} Lucía`, phone: `6${String(Date.now()).slice(-8)}` });
    await post(context, '/appointment/recurring', {
      customer_id: customer.id,
      services: [{ service_id: service.id }],
      staff_id: member.id,
      frequency: 'weekly',
      start_date: day,
      time: '10:00',
      max_occurrences: 3,
    });
    const series = psql(`select id from appointment_recurring where customer_id = '${customer.id}'`);

    await test.step('APPOINTMENT-F15', async () => {
      await shown(page).getByTestId('appointment-toolbar-view-series').click();
      await openedRow(page, shown(page).locator(`[data-testid=appointment-series-row][data-id="${series}"]`));
      const toggle = shown(page).getByTestId(`appointment-series-toggle-${series}`);
      await withoutConnection(context, async () => {
        await toggle.click();
        await expect(toastSaying(page, 'Could not connect to the server.')).toBeVisible();
        await expect.poll(() => isChecked(toggle)).toBe(true);
        await capturedAtEachSize(page, 'APPOINTMENT-F15-refused', toggle);
      });
    });

    await test.step('FLOW-F03', async () => {
      const flow = await manualFlow(context, `${TAG} Weekly`, [{ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: TAG } }], []);
      await page.goto(`${A}/flow/automations`);
      const toggle = shown(page).getByTestId(`flow-list-toggle-${flow}`);
      await expect(toggle).toBeVisible();
      await withoutConnection(context, async () => {
        await toggle.click();
        await expect(toastSaying(page, 'It could not be done right now.')).toBeVisible();
        await expect.poll(() => isChecked(toggle)).toBe(true);
        await capturedAtEachSize(page, 'FLOW-F03-refused', toggle);
      });
    });

    await test.step('SERVICE-F32', async () => {
      await page.goto(`${A}/service/services`);
      await rowAction(page, 'service-services', service.id, 'edit');
      const toggle = page.locator('[data-testid^=service-professionals-active-]');
      await expect(toggle).toBeVisible();
      await withoutConnection(context, async () => {
        await toggle.click();
        await expect(page.getByTestId('service-professionals-error')).toBeVisible();
        await expect.poll(() => isChecked(toggle)).toBe(true);
        await capturedAtEachSize(page, 'SERVICE-F32-refused', toggle);
      });
    });

    await test.step('WHATSAPP_INBOX-F35', async () => {
      const { conversation_id: conversation } = receive(e2ePhone(), 'Hola', `${TAG} Marta`);
      await page.goto(`${A}/whatsapp_inbox/inbox?conversation=${conversation}`);
      const status = shown(page).getByTestId('whatsapp-inbox-detail-status-choice');
      await expect(status).toBeVisible();
      await withoutConnection(context, async () => {
        await shown(page).getByTestId('whatsapp-inbox-detail-status-pending').click();
        await expect(shown(page).getByTestId('whatsapp-inbox-action-error')).toBeVisible();
        await expect(status).toHaveJSProperty('value', 'open');
        await capturedAtEachSize(page, 'WHATSAPP_INBOX-F35-refused', status);
      });
    });
  } finally {
    await context.close();
  }
});
