// BASE-F108 · «Report a problem» from the user menu, without leaving the hub, as a
// person sees it at 375, 820 and 1440, against the stack's SaaS with no mocks: the user menu's entry opens the dialog of
// `@erplora/ui` in the hub (no new tab, the address does not move), «Send report» marks both fields when they are missing, and the report
// reaches erplora.com, which mails its support mailbox «Reply-To» the account, with «From: Hub» and this business
// (ACCOUNTS-F38), read here from the stack SaaS's mail folder. One report per run: erplora.com limits them per account
// (SUPPORT_REPORT_RATELIMIT), so the other sizes cancel theirs.
// flow: BASE-F108 base-user-menu-report
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { MAIL_DIR, OWNER } from './saas-sign-in';
import { A } from './stack';
import { openUserCard } from './access-door';

const VIEWPORTS = [
  // A low phone too: the sheet scrolls its fields, and «Send report» stays on screen.
  { label: '375x667', width: 375, height: 667 },
  { label: '820x1180', width: 820, height: 1180 },
  { label: '1440x900', width: 1440, height: 900 },
];

/** The Home painted (loaded again unless `reload` is false), then the person at the top of the side menu tapped: its
 *  popover presented. */
async function openUserMenu(page: Page, reload = true): Promise<void> {
  if (reload) await page.goto(`${A}/`);
  await expect(shown(page).locator('[data-testid="setup-progress"]')).toBeVisible();
  await openUserCard(page);
}

/** «Report a problem» of the user menu: the dialog presents itself in the hub, never a tab of erplora.com. `label` names
 *  the capture of the menu, with both ways to support: to talk and to tell of a failure. */
async function openReport(page: Page, { reload = true, label }: { reload?: boolean; label?: string } = {}): Promise<void> {
  await openUserMenu(page, reload);
  const entries = page.locator('ion-popover [data-testid^="user-menu-"]');
  await expect(entries.filter({ hasText: /^\s*(My account|Support|Report a problem)\s*$/ })).toHaveText([
    'My account',
    'Support',
    'Report a problem',
  ]);
  if (label) await capture(page, `BASE-F108-user-menu-${label}`);
  const popups: Page[] = [];
  page.context().on('page', (opened) => popups.push(opened));
  const presented = page.evaluate(
    () => new Promise<void>((resolve) => document.addEventListener('ionModalDidPresent', () => resolve(), { once: true })),
  );
  const entry = page.locator('ion-popover [data-testid="user-menu-report"]');
  await expect(entry).toContainText('Report a problem');
  await expect(entry.locator('a.item-native')).toHaveCount(0);
  await entry.click();
  await presented;
  expect(popups, 'no tab of erplora.com opens').toEqual([]);
  await expect(page).toHaveURL(`${A}/`);
  // The user menu closed before the dialog opened: never under it.
  await expect(page.locator('ion-popover [data-testid="user-menu-report"]')).toBeHidden();
}

const dialog = (page: Page) => page.locator('ion-modal[data-testid="report-problem"]');

async function fill(page: Page, subject: string): Promise<void> {
  await dialog(page).getByTestId('report-problem-subject').locator('input').fill(subject);
  await dialog(page).getByTestId('report-problem-description').locator('textarea').fill('It prints half a ticket and stops.');
}

/** The support mail the stack's SaaS wrote (Django's file backend) since `since` for `subject`, whole. */
function supportMail(subject: string, since: number): string | undefined {
  for (const name of readdirSync(MAIL_DIR)) {
    const path = join(MAIL_DIR, name);
    if (statSync(path).mtimeMs < since - 1000) continue;
    const message = readFileSync(path, 'utf8')
      .split(/^-{79}[ \t]*$/m)
      .find((part) => part.includes(`Subject: [Support] ${subject}`));
    if (message) return message.replace(/=\r?\n/g, '');
  }
  return undefined;
}

test('BASE-F108 — «Report a problem» opens in the hub at every size; «Send report» marks both fields when they are missing; «Cancel» sends nothing', async ({ page }) => {
  await login(page, A, '/');
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await openReport(page, { label: vp.label });
    const modal = dialog(page);
    // Named by its title: Ionic moves the name into its own dialog, in its shadow root.
    await expect(page.getByRole('dialog', { name: 'Report a problem' })).toBeVisible();
    await expect(modal.getByTestId('report-problem-intro')).toHaveText('Tell us what went wrong. We will reply by email.');
    await expect(modal.getByTestId('report-problem-context')).toHaveText(
      'Your account, your businesses, the page you came from and your browser go with your report.',
    );
    const send = modal.getByTestId('report-problem-submit');
    await expect(send).toHaveText('Send report');
    await send.click();
    await expect(modal.getByText('Fill in this field.')).toHaveCount(2);
    await capture(page, `BASE-F108-missing-${vp.label}`);
    await fill(page, `Printer stops ${vp.label}`);
    await expect(modal.getByText('Fill in this field.')).toHaveCount(0);
    // The dialog whole inside the screen: a sheet from the bottom on a phone, a centred card from 640 px.
    const box = await modal.locator('.ep-form-modal__content').boundingBox();
    expect(box, `the dialog is painted at ${vp.label}`).not.toBeNull();
    expect(box!.x, `inside on the left at ${vp.label}`).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width, `inside on the right at ${vp.label}`).toBeLessThanOrEqual(vp.width + 0.5);
    await expect(send, `«Send report» on screen at ${vp.label}`).toBeInViewport();
    await capture(page, `BASE-F108-dialog-${vp.label}`);
    const dismissed = page.evaluate(
      () => new Promise<void>((resolve) => document.addEventListener('ionModalDidDismiss', () => resolve(), { once: true })),
    );
    await modal.getByTestId('report-problem-cancel').click();
    await dismissed;
    await expect(page).toHaveURL(`${A}/`);
  }
});

test('BASE-F108 — the report reaches erplora.com\'s support «Reply-To» the account, with this business, without leaving the hub', async ({ page }) => {
  await login(page, A, '/');
  await page.setViewportSize({ width: 1440, height: 900 });
  const subject = `Printer stops ${Date.now()}`;
  const since = Date.now();
  await openReport(page);
  await fill(page, subject);
  await dialog(page).getByTestId('report-problem-submit').click();
  const sent = dialog(page).getByTestId('report-problem-sent');
  await expect(sent).toContainText('Report sent');
  await expect(sent).toContainText(`will reply to ${OWNER.email} as soon as possible.`);
  await expect(page).toHaveURL(`${A}/`);
  await capture(page, 'BASE-F108-sent-1440');

  await expect.poll(() => supportMail(subject, since) !== undefined, { timeout: 15_000 }).toBe(true);
  const mail = supportMail(subject, since)!;
  const hubId = psql("SELECT id FROM base_hub WHERE slug = 'a'");
  expect(mail).toMatch(new RegExp(`^Reply-To: ${OWNER.email}$`, 'mi'));
  expect(mail).toContain('It prints half a ticket and stops.');
  expect(mail).toContain('From: Hub');
  expect(mail).toContain(`Business: a (${hubId})`);
  expect(mail).toContain('Page: /');

  // «Close» closes it; opened again (the same page, never reloaded), it starts empty.
  const dismissed = page.evaluate(
    () => new Promise<void>((resolve) => document.addEventListener('ionModalDidDismiss', () => resolve(), { once: true })),
  );
  await dialog(page).getByTestId('report-problem-done').click();
  await dismissed;
  await openReport(page, { reload: false });
  await expect(dialog(page).getByTestId('report-problem-subject').locator('input')).toHaveValue('');
  await expect(dialog(page).getByText('Fill in this field.')).toHaveCount(0);
});
