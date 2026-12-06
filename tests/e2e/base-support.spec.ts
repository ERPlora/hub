// flow: BASE-F135
// The owner of hub `a` talks to ERPlora's support against the stack's SaaS, with no mocks, in Spanish, at 375, 820 and
// 1440: they write from the user menu's «Soporte» with a screenshot, support answers and it comes into the open
// conversation without reloading and is read; a second answer finds them on another screen, the bell says it and «Leer la
// respuesta» opens it. An employee of the business never sees it.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { openUserCard } from './access-door';
import { actionPanel, arrivalCard, bellSays, bellTotal, featureNotice, noticeButton, serverCounter } from './action-center';
import { capture } from './captures';
import { saveSessionForTheSweep } from './login';
import { horizontalOverflow, shown, testid } from './page-on-view';
import { collectProblems } from './problems';
import { psql } from './psql';
import { EMPLOYEE, OWNER } from './saas-sign-in';
import { A } from './stack';
import { spanishPerson } from './home-helpers';
import { forgetConversation, isRead, lastWritten, supportAnswers } from './support-agent';

const KEY = 'base.support_replies';
const TITLE = '1 respuesta nueva de soporte';
const SIZES = [
  { width: 375, height: 667 },
  { width: 820, height: 1180 },
  { width: 1440, height: 900 },
] as const;

const forget = (): void => {
  forgetConversation(OWNER.email);
  psql('delete from base_supportunread');
};

const message = (page: Page, text: string): Locator => testid(page, 'support-chat-message').filter({ hasText: text });

async function snap(page: Page, name: string, { width, height }: (typeof SIZES)[number]): Promise<void> {
  expect(await horizontalOverflow(page), `${name} at ${width}: no sideways scroll`).toBeLessThanOrEqual(0);
  await capture(page, `BASE-F135-${name}-${width}x${height}`);
}

/** «Soporte» of the user menu, which opens in the hub, never in a tab of erplora.com. */
async function openSupport(page: Page): Promise<void> {
  await openUserCard(page);
  const entry = page.locator('ion-popover [data-testid="user-menu-support"]');
  await expect(entry).toContainText('Soporte');
  await entry.click();
  await expect(page).toHaveURL(`${A}/support`);
  await expect(testid(page, 'support-chat')).toBeVisible();
}

test.describe.configure({ mode: 'serial' });
test.beforeEach(forget);
test.afterAll(forget);

for (const size of SIZES) {
  test(`at ${size.width}: the owner writes to support with a screenshot, and reads both answers`, async ({ browser }) => {
    const { context, page } = await spanishPerson(browser, size);
    const problems = await collectProblems(page);
    try {
      const pending = await bellTotal(context);
      await page.goto(`${A}/employees`);
      await expect(shown(page).locator('ion-title').first()).toContainText('Empleados');
      const screenshot = await capture(page, `BASE-F135-attached-${size.width}x${size.height}`);
      await openSupport(page);
      await expect(testid(page, 'support-chat-empty')).toContainText('¿En qué podemos ayudarte?');
      await snap(page, 'empty', size);

      await testid(page, 'support-chat-input').locator('textarea').fill('No veo a mi camarera nueva en esta lista.');
      await testid(page, 'support-chat-attach-input').setInputFiles({ name: 'empleados.png', mimeType: 'image/png', buffer: screenshot });
      await expect(testid(page, 'support-chat-draft-file')).toContainText('empleados.png');
      await snap(page, 'draft', size);
      await testid(page, 'support-chat-send').click();

      const mine = message(page, 'No veo a mi camarera nueva');
      await expect(mine).toBeVisible();
      await expect(testid(page, 'support-chat-draft-file')).toHaveCount(0);
      const picture = mine.locator('img');
      await expect(picture).toHaveAttribute('src', /^\/api\/support\/attachments\?id=/);
      await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
      expect(lastWritten(OWNER.email)).toEqual({
        text: 'No veo a mi camarera nueva en esta lista.',
        origin: 'hub',
        hub: 'a',
        page: '/employees',
        files: ['empleados.png'],
      });

      supportAnswers(OWNER.email, '¿Ha aceptado ya la invitación que le llegó por correo?');
      await expect(message(page, '¿Ha aceptado ya la invitación')).toContainText('Sam');
      await expect.poll(() => isRead(OWNER.email), { timeout: 30_000 }).toBe(true);
      expect(await serverCounter(context, KEY)).toBeUndefined();
      await snap(page, 'answered', size);
      await saveSessionForTheSweep(context);

      await page.goto(`${A}/`);
      await bellSays(page, pending);
      supportAnswers(OWNER.email, 'Te dejo los pasos para volver a invitarla.', 'pasos.txt');
      await expect(arrivalCard(page)).toContainText(TITLE);
      await bellSays(page, pending + 1);
      await expect(arrivalCard(page)).toHaveCount(0, { timeout: 15_000 });
      const featured = await featureNotice(page, TITLE);
      await expect(featured.locator('.action-featured__body')).toContainText('El equipo de soporte de ERPlora te ha respondido.');
      await snap(page, 'bell', size);
      await noticeButton(featured, 'Leer la respuesta').click();

      await expect(page).toHaveURL(`${A}/support`);
      await expect(actionPanel(page)).toBeHidden();
      const steps = message(page, 'Te dejo los pasos');
      await expect(steps).toBeInViewport();
      const [file] = await Promise.all([page.waitForEvent('download'), steps.getByTestId('support-chat-file').click()]);
      expect(file.suggestedFilename()).toBe('pasos.txt');
      await bellSays(page, pending);
      expect(await serverCounter(context, KEY)).toBeUndefined();
      await snap(page, 'file', size);
      expect(await problems()).toMatchObject({ csp: [], console: [], page: [] });
    } finally {
      await context.close();
    }
  });
}

test('an employee of the business is not told what support answers the owner, and their conversation is their own', async ({ browser }) => {
  const owner = await spanishPerson(browser, SIZES[2]);
  await openSupport(owner.page);
  await testid(owner.page, 'support-chat-input').locator('textarea').fill('Hola');
  await testid(owner.page, 'support-chat-send').click();
  await expect(message(owner.page, 'Hola')).toBeVisible();
  await owner.context.close();
  supportAnswers(OWNER.email, '¿En qué te ayudo?');

  const { context, page } = await spanishPerson(browser, SIZES[2], EMPLOYEE);
  try {
    expect(await serverCounter(context, KEY)).toBeUndefined();
    await openSupport(page);
    await expect(testid(page, 'support-chat-empty')).toBeVisible();
  } finally {
    await context.close();
  }
});
