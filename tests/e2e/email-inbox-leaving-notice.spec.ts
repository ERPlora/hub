// flow: EMAIL_INBOX-F24
// «Saved in Drafts» on leaving a new email half written, whichever way out is taken, in a hidden Chrome against the
// run's fake mail servers (email-inbox-helpers.ts): it is said as the person leaves, once, on the screen they went to,
// and not on the way back; left before it was first kept, the person stays on the screen they went to. In the three
// sizes, in Spanish.
import { expect, type Page, test } from '@playwright/test';

import { eachSpecOwnsTheInbox, ownerAt, startNewEmail } from './email-inbox-helpers';
import { FLEET_SIZES, shown, testid } from './page-on-view';
import { capturedAtSizes } from './service-helpers';
import { fromSideMenu, openFromMyApps } from './topbar';

const RUN = Date.now();
const TO = 'comercial@distribuciones.example';
const SIZES = FLEET_SIZES.map((size) => ({ ...size, label: `${size.width}x${size.height}` }));
const INBOX = /\/email_inbox\/inbox/;

eachSpecOwnsTheInbox({ connect: 'citas@salon.example' });

const WAYS_OUT: { name: string; away: RegExp; leave: (page: Page) => Promise<void> }[] = [
  { name: 'own-arrow', away: INBOX, leave: (page) => testid(page, 'email-inbox-compose-close').click() },
  { name: 'side-menu-home', away: /:\d+\/$/, leave: (page) => fromSideMenu(page, 'home') },
  { name: 'topbar-back', away: /:\d+\/$/, leave: (page) => testid(page, 'topbar-back').click() },
  { name: 'my-apps-sale', away: /\/sale/, leave: (page) => openFromMyApps(page, /Ventas/) },
  { name: 'my-apps-tax', away: /\/tax/, leave: (page) => openFromMyApps(page, /Impuestos/) },
  { name: 'browser-back', away: INBOX, leave: async (page) => void (await page.goBack()) },
];

const notice = (page: Page) => page.getByTestId('toast').filter({ hasText: 'Guardado en Borradores' });

/** Counts every «Saved in Drafts» the page shows from now on, also one gone before it is looked at. */
async function countNotices(page: Page): Promise<() => Promise<number>> {
  await page.evaluate(() => {
    const seen = new Set<Element>();
    new MutationObserver(() => {
      for (const one of document.querySelectorAll('[data-testid=toast]')) if (one.textContent?.includes('Guardado en Borradores')) seen.add(one);
      document.documentElement.dataset.noticesSeen = String(seen.size);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  return () => page.evaluate(() => Number(document.documentElement.dataset.noticesSeen ?? 0));
}

/** The inbox opened from Home, as a person does, and a new email half written in it. */
async function halfWritten(page: Page, subject: string): Promise<void> {
  await openFromMyApps(page, /Bandeja de correo/);
  await expect(testid(page, 'email-inbox-primary-action')).toBeVisible({ timeout: 15_000 });
  await startNewEmail(page, TO, subject);
  await testid(page, 'email-inbox-composer-text').locator('textarea').fill('Os paso el pedido de la semana.');
}

for (const size of SIZES) {
  test(`says «Saved in Drafts» once, whichever way out is taken, at ${size.label}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { page } = await ownerAt(browser, '/home');
    await page.setViewportSize(size);
    const seen = await countNotices(page);
    for (const [before, way] of WAYS_OUT.entries()) {
      await test.step(way.name, async () => {
        await halfWritten(page, `Pedido ${RUN} ${way.name} ${size.label}`);
        await expect(testid(page, 'email-inbox-composer-status')).toContainText('Borrador guardado', { timeout: 15_000 });
        await way.leave(page);
        await expect(notice(page)).toBeVisible({ timeout: 5_000 });
        await expect(page).toHaveURL(way.away);
        await capturedAtSizes(page, `email-inbox-left-by-${way.name}`, [size], () => expect(notice(page)).toBeVisible());
        await page.setViewportSize(size);
        await expect(notice(page)).toBeHidden({ timeout: 15_000 });

        if (way.away !== INBOX) await openFromMyApps(page, /Bandeja de correo/);
        await expect(page).toHaveURL(INBOX);
        await expect(testid(page, 'email-inbox-compose')).toBeHidden();
        // As long as a late notice would take to show.
        await page.waitForTimeout(1_500);
        expect(await seen(), way.name).toBe(before + 1);
      });
    }
  });

  test(`left before it was first kept, it is kept, said, and the person stays where they went, at ${size.label}`, async ({ browser }) => {
    const { page } = await ownerAt(browser, '/home');
    await page.setViewportSize(size);
    const subject = `Pedido ${RUN} deprisa ${size.label}`;
    await halfWritten(page, subject);
    await openFromMyApps(page, /Impuestos/);
    await expect(notice(page)).toBeVisible({ timeout: 5_000 });
    // Longer than a save waits after the last change.
    await page.waitForTimeout(3_000);
    await expect(page).toHaveURL(/\/tax/);

    await page.goto('/email_inbox/inbox?folder=drafts');
    await expect(shown(page).getByText(subject).first()).toBeVisible({ timeout: 15_000 });
  });

  test(`says nothing of a blank email, nor of one thrown away or sent, at ${size.label}`, async ({ browser }) => {
    const { page } = await ownerAt(browser, '/home');
    await page.setViewportSize(size);
    const seen = await countNotices(page);
    await openFromMyApps(page, /Bandeja de correo/);
    await testid(page, 'email-inbox-primary-action').click();
    await expect(testid(page, 'email-inbox-compose')).toBeVisible();
    await openFromMyApps(page, /Impuestos/);
    await expect(page).toHaveURL(/\/tax/);

    await halfWritten(page, `Pedido ${RUN} tirado ${size.label}`);
    await expect(testid(page, 'email-inbox-composer-status')).toContainText('Borrador guardado', { timeout: 15_000 });
    await testid(page, 'email-inbox-composer-discard').click();
    await page.getByRole('button', { name: 'Descartar', exact: true }).click();
    await expect(testid(page, 'email-inbox-composer-text').locator('textarea')).toHaveValue('');
    await openFromMyApps(page, /Impuestos/);
    await expect(page).toHaveURL(/\/tax/);

    await halfWritten(page, `Pedido ${RUN} enviado ${size.label}`);
    await testid(page, 'email-inbox-composer-send').click();
    await expect(page.getByTestId('toast').filter({ hasText: 'Enviado' }).first()).toBeVisible();
    await openFromMyApps(page, /Impuestos/);
    await expect(page).toHaveURL(/\/tax/);
    await page.waitForTimeout(1_500);
    expect(await seen()).toBe(0);
  });
}
