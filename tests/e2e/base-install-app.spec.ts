// The Hub installs from the browser as an app: Chrome reads the web manifest the shell links and, with no
// installability error, offers «Install app» and opens it from its icon full screen, without the browser's bar.
// Chrome's own verdict is read through the DevTools protocol, on the Access page a phone opens before entering and on
// the Home once inside, with no CSP complaint. Chrome never installs from a private window, which is what a Playwright
// context is, so the spec runs in a profile of its own, as a phone's Chrome does. The Home in three sizes.
// flow: BASE-F132
import { rm } from 'node:fs/promises';

import { expect, test, type Page } from '@playwright/test';

import { capture } from './captures';
import { THREE_SIZES } from './page-on-view';
import { collectProblems } from './problems';
import { signInOwner } from './reports-local-auth';
import { A } from './stack';

const MANIFEST = '/static/base/manifest.webmanifest';

interface AppManifest {
  url: string;
  errors: { message: string }[];
  data?: string;
}

/** What Chrome makes of the page's web manifest, and what stops it offering to install the page. */
async function chromeVerdict(page: Page): Promise<{ manifest: AppManifest; installErrors: unknown[] }> {
  const cdp = await page.context().newCDPSession(page);
  try {
    const manifest = (await cdp.send('Page.getAppManifest')) as AppManifest;
    const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
    return { manifest, installErrors: installabilityErrors };
  } finally {
    await cdp.detach();
  }
}

async function expectInstallable(page: Page, where: string): Promise<void> {
  await expect(page.locator('head link[rel="manifest"]'), `${where} links the manifest`).toHaveAttribute('href', MANIFEST);
  const { manifest, installErrors } = await chromeVerdict(page);
  expect(manifest.url, `${where}: the manifest Chrome read`).toBe(`${A}${MANIFEST}`);
  expect(manifest.errors, `${where}: Chrome parses the manifest`).toEqual([]);
  expect(JSON.parse(manifest.data ?? '{}')).toMatchObject({ name: 'ERPlora', display: 'standalone', start_url: '/' });
  expect(installErrors, `${where}: nothing stops Chrome offering to install the Hub`).toEqual([]);
}

test('Chrome can install the Hub as a full-screen app, before entering and inside', async ({ playwright }, testInfo) => {
  const [phone] = THREE_SIZES;
  // The profile is some 30 MB and a run's folder is kept, so it goes once Chrome has closed.
  const profile = testInfo.outputPath('chrome-profile');
  const context = await playwright.chromium.launchPersistentContext(profile, {
    channel: 'chrome',
    headless: testInfo.project.use.headless,
    viewport: { width: phone.width, height: phone.height },
  });
  try {
    const [page] = context.pages();
    await page.goto(`${A}/login`);
    await expect(page).toHaveURL(/\/login/);
    await expectInstallable(page, 'the Access page');

    await signInOwner(context);
    const problems = await collectProblems(page);
    await page.goto(`${A}/`);
    await expect(page.getByTestId('home-date')).toBeVisible();
    await expectInstallable(page, 'the Home');

    for (const size of THREE_SIZES) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await capture(page, `BASE-F132-install-home-${size.label}`);
    }
    expect((await problems()).csp, 'no CSP complaint on the Home').toEqual([]);
  } finally {
    await context.close();
    await rm(profile, { recursive: true, force: true });
  }
});
