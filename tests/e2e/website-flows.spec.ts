// Publishing the website app's page and the page itself (apps/website, WEBSITE-F07 … F12), one test each (its key in the
// title and in `// flow:`); the editor's flows (F01 … F06) are in website-flows.editor.spec.ts, with the same hooks and
// steps (`websiteFlowsSpec` and the rest in website-helpers.ts). Each is done end to end on the real stack as the owner
// of hub `a` and as a visitor without a session, and seen at 390×844, 834×1112 and 1440×900: `threeShots` resizes,
// brings what the flow shows into sight, checks nothing scrolls sideways and saves
// `.artifacts/APP-WEBSITE-<key>-<width>.png`. Each test starts from the same site, saved and taken offline through the
// API (`reset`), so any one runs alone. The four designs in light and dark, the palette's colours and the editor's
// typing regression stay in website.spec.ts; the deeper cases of each flow live in the app's pytest and Vitest suites.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { horizontalOverflow, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { MAIL_DIR, OWNER } from './saas-sign-in';
import { A, SAAS } from './stack';
import { topbarApps } from './topbar';
import { readMailCode } from './mail';
import {
  atRest,
  baseline,
  field,
  getSite,
  HERO,
  openSection,
  owner,
  PHONE,
  photo,
  publishApi,
  reset,
  save,
  showView,
  threeShots,
  visitor,
  websiteFlowsSpec,
  WIDE,
} from './website-helpers';

const TEMPLATES = ['classic', 'modern', 'minimal', 'bold'] as const;
/** Hub `a`'s public address, as the editor and the QR give it. */
const PUBLIC_URL = `${A}/`;
/** Google's own example of a Place ID (Sydney's office): never asked here. */
const PLACE_ID = 'ChIJN1t_tDeuEmsRUsoyG83frY4';

websiteFlowsSpec();

/** The confirmation `title` asks, accepted. */
async function confirmDialog(page: Page, title: string): Promise<void> {
  const dialog = page.locator('ion-modal.ep-form-modal').filter({ hasText: title });
  await expect(dialog).toBeVisible();
  await dialog.locator('.ep-form-modal__submit').click();
  await expect(dialog).toBeHidden();
}

// flow: WEBSITE-F07
test('WEBSITE-F07: «Publish» asks first, saves what is unsaved and puts the page online; later changes wait', async ({ browser }) => {
  const { page } = owner;
  await reset(page);
  await expect(page.getByTestId('website-status-offline').or(page.getByTestId('website-status-never'))).toBeVisible();
  await openSection(page, 'hero');
  await field(page, 'website-field-hero-tagline').fill('Open every day');
  await page.getByTestId('website-publish').click();
  // The shell keeps its own dialogs (the assistant's, «Report a problem») mounted and hidden: this one by its title.
  await expect(page.locator('ion-modal.ep-form-modal').filter({ hasText: 'Publish your website?' })).toContainText(
    `Whoever opens ${PUBLIC_URL} will see this version`,
  );
  await confirmDialog(page, 'Publish your website?');
  await expect(page.getByTestId('website-status-live')).toHaveText(`Your website is online at ${PUBLIC_URL}`, { timeout: 15_000 });
  await expect(page.getByTestId('website-status-changes')).toHaveCount(0);
  const before = await getSite();
  expect(before.is_live).toBe(true);
  expect(before.content.hero.tagline).toBe('Open every day');
  const { context, page: visiting } = await visitor(browser);
  await visiting.goto(`${A}/`);
  await expect(visiting.getByText('Open every day')).toBeVisible();
  // A change after publishing stays in the draft until the next publication.
  await field(page, 'website-field-hero-tagline').fill('Open every day but Sunday');
  await save(page);
  await expect(page.getByTestId('website-status-changes')).toHaveText('You have changes that are not published yet.');
  await visiting.reload();
  await expect(visiting.getByText('Open every day', { exact: true })).toBeVisible();
  await context.close();
  await threeShots(page, 'F07', () => page.getByTestId('website-status-live'));
  // Declined, nothing is published.
  await page.getByTestId('website-publish').click();
  const dialog = page.locator('ion-modal.ep-form-modal').filter({ hasText: 'Publish your website?' });
  await dialog.locator('.ep-form-modal__cancel').click();
  await expect(dialog).toBeHidden();
  expect((await getSite()).published_version).toBe(before.published_version);
});

// flow: WEBSITE-F08
test('WEBSITE-F08: «Take offline» asks first, and the address goes back to the team’s sign-in; nothing is lost', async ({
  browser,
}) => {
  const { page } = owner;
  await reset(page);
  await publishApi();
  await expect(page.getByTestId('website-status-live')).toBeVisible({ timeout: 15_000 });
  const version = (await getSite()).published_version;
  await page.getByTestId('website-unpublish').click();
  await expect(page.locator('ion-modal.ep-form-modal').filter({ hasText: 'Take your website offline?' })).toContainText(
    `${PUBLIC_URL} will go back to your team's sign-in page`,
  );
  await confirmDialog(page, 'Take your website offline?');
  await expect(page.getByTestId('website-status-offline')).toHaveText('Your website is offline. Publish it to put it back online.', {
    timeout: 15_000,
  });
  await expect(page.getByTestId('website-unpublish')).toHaveCount(0);
  const site = await getSite();
  expect(site.published_version).toBe(version);
  expect(site.content.hero.title).toBe(HERO);
  await threeShots(page, 'F08', () => page.getByTestId('website-status-offline'));
  const { context, page: visiting } = await visitor(browser);
  await visiting.goto(`${A}/`);
  await visiting.waitForURL((url) => url.origin === SAAS, { timeout: 30_000 });
  await context.close();
});

// flow: WEBSITE-F09
test('WEBSITE-F09: «Share and QR» gives the address to copy and its QR as PNG and SVG', async () => {
  const { page } = owner;
  await reset(page);
  await owner.context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: A });
  await page.getByTestId('website-share').click();
  await expect(page.getByTestId('website-share-url')).toContainText(PUBLIC_URL);
  // Offline, the address still opens the team's sign-in; signed in here, it opens the app.
  await expect(page.getByTestId('website-share-not-live')).toBeVisible();
  await expect(page.getByTestId('website-share-signed-in')).toBeVisible();
  const qr = page.getByTestId('website-share-qr');
  await expect(qr).toBeVisible();
  await expect.poll(() => qr.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await page.getByTestId('website-share-copy').click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(PUBLIC_URL);
  for (const [button, name] of [
    ['website-share-png', 'website-qr-a.png'],
    ['website-share-svg', 'website-qr-a.svg'],
  ] as const) {
    const download = page.waitForEvent('download');
    await page.getByTestId(button).click();
    expect((await download).suggestedFilename()).toBe(name);
  }
  await threeShots(page, 'F09', () => page.getByTestId('website-share-qr'));
  await page.getByTestId('website-share-close').click();
  await expect(page.getByTestId('website-share-qr')).toBeHidden();
});

// flow: WEBSITE-F10
test('WEBSITE-F10: a visitor opens the address and gets the page in any design, without cookies, in her language', async ({
  browser,
}) => {
  test.setTimeout(300_000);
  const { page } = owner;
  for (const template of TEMPLATES) {
    await reset(page, baseline(template));
    await publishApi();
    for (const vp of THREE_SIZES) {
      const { context, page: visiting } = await visitor(browser, { width: vp.width, height: vp.height });
      const response = await visiting.goto(`${A}/`);
      expect(response?.status(), `${template} at ${vp.label}`).toBe(200);
      const headers = response?.headers() ?? {};
      expect(headers['set-cookie'], 'the public page sets no cookie').toBeUndefined();
      expect(headers['cache-control']).toBe('public, max-age=60');
      expect(headers.vary).toMatch(/Accept-Language/);
      expect(headers.vary).toMatch(/Cookie/);
      // Its own policy: our bundle only, no nonce (the page is cached and shared), framed by nobody.
      const csp = headers['content-security-policy'] ?? '';
      expect(csp).toMatch(/script-src 'self'(;| [^;]*localhost)/);
      expect(csp).toContain("frame-ancestors 'none'");
      expect(csp).not.toContain('nonce-');
      expect(csp).not.toContain('strict-dynamic');
      await expect(visiting.locator('body')).toHaveClass(new RegExp(`ws-${template}`));
      await expect(visiting.getByRole('heading', { level: 1 })).toHaveText(new RegExp(HERO, 'i'));
      await expect(visiting.locator('header a[href="/auth/login"]')).toHaveText('Log in');
      await expect(visiting.locator('[data-ep-section="contact"]')).toContainText(PHONE);
      await expect(visiting.locator('[data-ep-section="location"]')).toContainText('Gran Vía 1');
      await expect(visiting.locator('header .navbar')).toHaveCSS('display', 'flex');
      expect(await horizontalOverflow(visiting)).toBeLessThanOrEqual(0);
      expect(await context.cookies(), 'nothing was left in the browser').toEqual([]);
      await atRest(visiting);
      await capture(visiting, `APP-WEBSITE-F10-${template}-${vp.label}`, { fullPage: true });
      if (template === 'classic') await capture(visiting, `APP-WEBSITE-F10-${vp.label}`);
      await context.close();
    }
  }
  // The chrome speaks the visitor's browser's language; what the owner wrote stays as written.
  const { context: spanish, page: es } = await visitor(browser, WIDE, 'es-ES');
  await es.goto(`${A}/`);
  await expect(es.locator('html')).toHaveAttribute('lang', 'es');
  await expect(es.locator('header a[href="/auth/login"]')).toHaveText('Entrar');
  await expect(es.locator('[data-ep-section="contact"]')).toContainText('Lunes');
  await expect(es.locator('[data-ep-section="contact"]')).toContainText('Cerrado');
  await expect(es.getByRole('heading', { level: 1 })).toHaveText(new RegExp(HERO, 'i'));
  await spanish.close();

  // «Log in» takes the visitor to ERPlora's sign-in and, signed in, back to the app; with a session `/` is the app.
  const { context: guest, page: entering } = await visitor(browser);
  await entering.goto(`${A}/`);
  await entering.locator('header a[href="/auth/login"]').click();
  await entering.waitForURL((url) => url.origin === SAAS, { timeout: 30_000 });
  const form = entering.getByTestId('login-form');
  await form.getByTestId('login-email').locator('input').fill(OWNER.email);
  await form.getByTestId('login-password').locator('input').fill(OWNER.password);
  const since = Date.now() - 2_000;
  await form.getByTestId('login-submit').click();
  const codeForm = entering.getByTestId('verify-email-form');
  const step = await Promise.race([
    codeForm.waitFor({ state: 'visible', timeout: 30_000 }).then(() => 'code' as const),
    entering.waitForURL((url) => url.origin === A, { timeout: 30_000 }).then(() => 'back' as const),
  ]);
  if (step === 'code') {
    const code = await readMailCode({ dir: MAIL_DIR, to: OWNER.email, since, timeout: 30_000 });
    const inputs = codeForm.locator('input:not([type=hidden])');
    if ((await inputs.count()) >= code.length) {
      for (const [index, digit] of [...code].entries()) await inputs.nth(index).fill(digit);
    } else {
      await inputs.first().fill(code);
    }
    await codeForm.getByTestId('verify-email-submit').click();
  }
  await entering.waitForURL(`${A}/`, { timeout: 30_000 });
  await topbarApps(entering).waitFor({ state: 'attached', timeout: 30_000 });
  await expect(entering.locator('body[class*="ws-"]')).toHaveCount(0);
  await entering.goto(`${A}/`);
  await topbarApps(entering).waitFor({ state: 'attached', timeout: 30_000 });
  await guest.close();
  // That entry was the owner's second browser: the session the next tests (and the `afterAll`) use is still open.
  const kept = await api(owner.context, A, 'GET', '/website/site');
  expect(kept.status, `the owner's own session after the visitor's entry: ${JSON.stringify(kept.data)}`).toBe(200);
});

// flow: WEBSITE-F11
test('WEBSITE-F11: the gallery takes photos one by one, in the order the owner sets, and the page shows that grid', async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const { page } = owner;
  await reset(page);
  await openSection(page, 'gallery');
  await expect(page.getByTestId('website-gallery-empty')).toBeVisible();
  for (const [index, [label, hue]] of ([
    ['One', 10],
    ['Two', 140],
    ['Three', 260],
  ] as const).entries()) {
    await page.getByTestId('website-gallery-add-file').setInputFiles({
      name: `work-${index + 1}.jpg`,
      mimeType: 'image/jpeg',
      buffer: await photo(page, label, hue),
    });
    await expect(page.getByTestId(`website-gallery-photo-${index}-image`)).toBeVisible({ timeout: 15_000 });
  }
  await expect(page.getByTestId('website-gallery-count')).toHaveText('3 of 12 photos');
  const src = (index: number) => page.getByTestId(`website-gallery-photo-${index}-image`).getAttribute('src');
  const [one, two, three] = [await src(0), await src(1), await src(2)];
  // «Three» up one place, then «One» out: «Three», «Two».
  await page.getByTestId('website-gallery-photo-2-up').click();
  expect([await src(0), await src(1), await src(2)]).toEqual([one, three, two]);
  await page.getByTestId('website-gallery-photo-0-remove').click();
  await expect(page.getByTestId('website-gallery-count')).toHaveText('2 of 12 photos');
  expect([await src(0), await src(1)]).toEqual([three, two]);
  await save(page);
  const images = (await getSite()).content.gallery.images as { url: string }[];
  expect(images.map((image) => image.url)).toEqual([three, two]);
  await threeShots(page, 'F11', () => page.getByTestId('website-gallery-count'), () => showView(page, 'Edit'));
  await publishApi();
  const { context, page: visiting } = await visitor(browser, { width: 834, height: 1112 });
  await visiting.goto(`${A}/`);
  const grid = visiting.locator('[data-ep-section="gallery"] .row-cols-2');
  await expect(grid).toHaveClass(/\brow-cols-md-3\b.*\brow-cols-lg-4\b/);
  const photos = grid.locator('img');
  expect(await photos.evaluateAll((all) => all.map((image) => image.getAttribute('src')))).toEqual([three, two]);
  for (let index = 0; index < 2; index++) {
    await photos.nth(index).scrollIntoViewIfNeeded();
    await expect.poll(() => photos.nth(index).evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }
  // Each one opens whole in another tab.
  await expect(grid.locator('a').first()).toHaveAttribute('target', '_blank');
  await expect(visiting.locator('header a[href="#gallery"]')).toHaveCount(1);
  await context.close();
});

// flow: WEBSITE-F12
test('WEBSITE-F12: the business’s Google Maps link is checked, and its rating and reviews show on the page', async ({ browser }) => {
  const { page } = owner;
  await reset(page);
  await openSection(page, 'reviews');
  const status = page.getByTestId('website-reviews-status');
  await expect(status).toHaveAttribute('data-state', 'empty');
  await field(page, 'website-field-reviews-place_ref').fill('Peluquería Manoli');
  await page.getByTestId('website-save').click();
  await expect(page.getByTestId('website-field-reviews-place_ref')).toContainText(
    'Paste the link of your business on Google Maps, or its Place ID.',
  );
  await field(page, 'website-field-reviews-place_ref').fill(PLACE_ID);
  await save(page);
  // This server has no key of Google's: the link is kept and the note says the reviews are not available yet.
  await expect(status).toHaveAttribute('data-state', 'unavailable');
  // Google's last good answer for that place, as the Hub keeps it in the site's row (the cache was never filled).
  const answer = {
    place_id: PLACE_ID,
    place_ref: PLACE_ID,
    name: "Pepe's Bakery",
    rating: 4.7,
    count: 128,
    maps_uri: `https://maps.google.com/?cid=1&place=${PLACE_ID}`,
    fetched_at: new Date().toISOString(),
    reviews: [
      {
        author: 'Lucía Romero',
        author_uri: 'https://www.google.com/maps/contrib/1',
        rating: 5,
        text: 'The best croissants in Madrid.',
        time: new Date(Date.now() - 40 * 86_400_000).toISOString(),
        uri: 'https://www.google.com/maps/reviews/1',
      },
    ],
  };
  // In base64: `psql()` hands the SQL to a shell inside double quotes, where the JSON's own quotes would end it.
  const encoded = Buffer.from(JSON.stringify(answer), 'utf8').toString('base64');
  psql(`update website_site set reviews_snapshot = convert_from(decode('${encoded}', 'base64'), 'UTF8')::jsonb`);
  await page.reload();
  await openSection(page, 'reviews');
  await expect(status).toHaveAttribute('data-state', 'ready');
  await expect(status).toContainText('Rating 4.7 out of 5 · reviews on Google: 128');
  await threeShots(page, 'F12', () => page.getByTestId('website-reviews-status'), () => showView(page, 'Edit'));
  await publishApi();
  const { context, page: visiting } = await visitor(browser, { width: 390, height: 844 });
  const google: string[] = [];
  visiting.on('request', (request) => {
    if (/google(apis)?\.com/.test(new URL(request.url()).hostname)) google.push(request.url());
  });
  await visiting.goto(`${A}/`);
  const section = visiting.locator('[data-ep-section="reviews"]');
  await expect(section).toContainText('4.7');
  await expect(section).toContainText('128 reviews on Google');
  await expect(section).toContainText('Lucía Romero');
  await expect(section).toContainText('The best croissants in Madrid.');
  await expect(section.getByRole('link', { name: /Write a review/ })).toHaveAttribute(
    'href',
    `https://search.google.com/local/writereview?placeid=${PLACE_ID}`,
  );
  await expect(visiting.locator('header a[href="#reviews"]')).toHaveCount(1);
  await section.scrollIntoViewIfNeeded();
  await atRest(visiting);
  await capture(visiting, 'APP-WEBSITE-F12-page-390');
  expect(google, 'the visitor’s browser never talks to Google').toEqual([]);
  await context.close();
});
