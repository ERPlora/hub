// The editor's flows of the website app (apps/website, WEBSITE-F01 … F06), one test each (its key in the title and in
// `// flow:`), with the hooks and steps of website-flows.spec.ts, where publishing it and its public page are (F07 …
// F12): `websiteFlowsSpec` and the rest in website-helpers.ts, the same site at the start of each test, the owner of hub
// `a`, a visitor without a session and the same three sizes.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { insideTheApp, pressBack as androidBack } from './system-back-helpers';
import { askedQuestion, discardChanges } from './unsaved-back-helpers';
import {
  field,
  getSite,
  HERO,
  openSection,
  owner,
  photo,
  publishApi,
  reset,
  save,
  setToggle,
  showView,
  threeShots,
  visitor,
  websiteFlowsSpec,
  WIDE,
} from './website-helpers';

const preview = (page: Page) => page.frameLocator('[data-testid="website-preview-frame"]');

websiteFlowsSpec();

// flow: WEBSITE-F01
test('WEBSITE-F01: the draft saves on its own after typing, and a refused field says why without losing it', async () => {
  const { page } = owner;
  await reset(page);
  await openSection(page, 'hero');
  await field(page, 'website-field-hero-title').fill('Bread and cakes since 1998');
  // The autosave, two seconds after the last change; nothing to press.
  await expect(page.getByTestId('website-save-state')).toHaveText(/Unsaved changes/);
  await expect(page.getByTestId('website-save-state')).toHaveText(/All changes saved/, { timeout: 15_000 });
  expect((await getSite()).content.hero.title).toBe('Bread and cakes since 1998');
  // Visitors see none of it until it is published.
  expect((await getSite()).is_live).toBe(false);

  await openSection(page, 'contact');
  await field(page, 'website-field-contact-email').fill('not-an-email');
  await page.getByTestId('website-save').click();
  const email = page.getByTestId('website-field-contact-email');
  await expect(email).toHaveClass(/ion-invalid/);
  await expect(email).toContainText('Enter a valid email address.');
  await expect(field(page, 'website-field-contact-email')).toHaveValue('not-an-email');
  await expect(page.getByTestId('website-save-error')).toBeVisible();
  await threeShots(page, 'F01', () => page.getByTestId('website-field-contact-email'), () => showView(page, 'Edit'));
  await field(page, 'website-field-contact-email').fill('');
  await save(page);
  expect((await getSite()).content.contact.email).toBe('');
});

// flow: WEBSITE-F01
test('WEBSITE-F01: a WhatsApp without its country code is a number of the business’s country, and one that is none says why under its field', async () => {
  const { page } = owner;
  await reset(page);
  await openSection(page, 'contact');
  const whatsapp = page.getByTestId('website-field-contact-whatsapp');
  await expect(whatsapp).toContainText(
    "Without a country code it is read as a number of this business's country; for another one, write its code (+44…).",
  );
  await field(page, 'website-field-contact-whatsapp').fill('600111');
  await page.getByTestId('website-save').click();
  await expect(whatsapp).toHaveClass(/ion-invalid/);
  await expect(whatsapp).toContainText(
    "This is not a valid number of the business's country: check the digits or write it with its country code (+44…).",
  );
  await expect(field(page, 'website-field-contact-whatsapp')).toHaveValue('600111');
  // Said once, under the field, and «Save» up the page goes down to it.
  await expect(page.getByTestId('website-save-error')).toHaveCount(0);
  await expect(whatsapp).toBeInViewport();
  await threeShots(page, 'F01-whatsapp', () => whatsapp, () => showView(page, 'Edit'));
  // As a business in Spain writes it: the chat is with +34 600 000 111.
  await field(page, 'website-field-contact-whatsapp').fill('600 000 111');
  await save(page);
  expect((await getSite()).content.contact.whatsapp).toBe('+34600000111');
  await threeShots(page, 'F01-whatsapp-kept', () => whatsapp, () => showView(page, 'Edit'));
});

// flow: WEBSITE-F02
test('WEBSITE-F02: a design, a palette with its colours changed and the background go to the draft and its preview', async () => {
  const { page } = owner;
  await reset(page);
  await page.getByTestId('website-template-bold').click();
  await expect(page.getByTestId('website-template-bold')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('website-palette-rose').click();
  await expect(page.getByTestId('website-palette-rose')).toHaveAttribute('aria-checked', 'true');
  // A colour written wrong is not taken, and says how to write it.
  const primary = field(page, 'website-colour-primary');
  await primary.fill('#12');
  await primary.blur();
  await expect(page.getByTestId('website-colour-primary')).toHaveClass(/ion-invalid/);
  await expect(page.getByTestId('website-colour-primary')).toContainText('Write the colour as #RRGGBB, for example #1A73E8.');
  await primary.fill('#aa3355');
  await primary.blur();
  await expect(page.getByTestId('website-colours-reset')).toBeVisible();
  await page.getByTestId('website-mode').locator('ion-segment-button').filter({ hasText: 'Dark' }).click();
  await save(page);
  const site = await getSite();
  expect(site.template).toBe('bold');
  expect(site.theme).toMatchObject({ palette: 'rose', custom: { primary: '#aa3355' }, mode: 'dark' });
  // Nothing of the content changed with the design.
  expect(site.content.hero.title).toBe(HERO);
  await expect(preview(page).locator('body.ws-bold')).toBeVisible();
  await expect(preview(page).locator('html')).toHaveAttribute('data-bs-theme', 'dark');
  await threeShots(page, 'F02', () => page.getByTestId('website-palette-rose'), () => showView(page, 'Edit'));
  // «Reset colours» gives the palette's own back.
  await page.getByTestId('website-colours-reset').click();
  await expect(page.getByTestId('website-colours-reset')).toHaveCount(0);
  await save(page);
  expect((await getSite()).theme).toMatchObject({ palette: 'rose', custom: null });
});

// flow: WEBSITE-F02
test('WEBSITE-F02: a colour written wrong is not saved, and the bar’s arrow and Android’s Back ask before leaving it', async () => {
  // Inside the installed app, so Android's Back can be pressed: a page of its own, the owner's session.
  const page = await owner.context.newPage();
  try {
    await insideTheApp(page);
    await reset(page);
    const primary = field(page, 'website-colour-primary');
    const before = await primary.inputValue();
    await primary.fill('#12zz');
    await primary.blur();
    await expect(page.getByTestId('website-colour-primary')).toContainText('Write the colour as #RRGGBB, for example #1A73E8.');
    await expect(page.getByTestId('website-save-state')).toHaveText(/Unsaved changes/);

    // The bar's arrow asks; «Keep editing» stays with what was written.
    const asked = await askedQuestion(page, () => shown(page).locator('[data-testid=topbar-back]').click(), 'the arrow');
    await capture(page, 'APP-WEBSITE-F02-colour-written-wrong-question');
    await asked.locator('.ep-form-modal__cancel').click();
    await expect(asked).toBeHidden();
    expect(new URL(page.url()).pathname).toBe('/website');
    await expect(primary).toHaveValue('#12zz');
    await threeShots(page, 'F02-colour-written-wrong', () => page.getByTestId('website-colour-primary'), () => showView(page, 'Edit'));
    await expect(page.getByTestId('website-save-state')).toHaveText(/Unsaved changes/);

    // Android's Back asks too; «Discard changes» leaves, and the colours saved before stay.
    await discardChanges(page, () => androidBack(page));
    await expect.poll(() => new URL(page.url()).pathname).not.toBe('/website');
    expect((await getSite()).theme).toMatchObject({ palette: 'ocean', custom: null });
    await page.goto(`${A}/website`);
    await expect(field(page, 'website-colour-primary')).toHaveValue(before);
  } finally {
    await page.close();
  }
});

// flow: WEBSITE-F03
test('WEBSITE-F03: «Show» puts a section on the page and takes it off; the bar, the header and the footer have none', async () => {
  const { page } = owner;
  await reset(page);
  for (const fixed of ['topbar', 'hero', 'footer']) await expect(page.getByTestId(`website-show-${fixed}`)).toHaveCount(0);
  await openSection(page, 'about');
  await setToggle(page, 'website-show-about', true);
  await field(page, 'website-field-about-text').fill('We bake with flour from the valley.');
  await save(page);
  await expect(preview(page).locator('[data-ep-section="about"]')).toContainText('We bake with flour from the valley.');
  await threeShots(page, 'F03', () => preview(page).locator('[data-ep-section="about"]'), () => showView(page, 'Preview'));
  await showView(page, 'Edit');
  await setToggle(page, 'website-show-about', false);
  await save(page);
  await expect(preview(page).locator('[data-ep-section="about"]')).toHaveCount(0);
  // Hidden, never lost.
  expect((await getSite()).content.about).toMatchObject({ hidden: true, text: 'We bake with flour from the valley.' });
});

// flow: WEBSITE-F04
test('WEBSITE-F04: an image is uploaded from its field, a file that is no image is refused, and «Remove» empties it', async () => {
  const { page } = owner;
  await reset(page);
  await openSection(page, 'topbar');
  await page.getByTestId('website-image-logo-file').setInputFiles({
    name: 'fake.png',
    mimeType: 'image/png',
    buffer: Buffer.from('this is not a picture'),
  });
  await expect(page.getByTestId('website-image-logo-error')).toHaveText('This file is not a PNG image.', { timeout: 15_000 });
  await page.getByTestId('website-image-logo-file').setInputFiles({
    name: 'logo.jpg',
    mimeType: 'image/jpeg',
    buffer: await photo(page, 'Logo', 20),
  });
  const thumbnail = page.getByTestId('website-image-logo-image');
  await expect(thumbnail).toBeVisible({ timeout: 15_000 });
  await expect(thumbnail).toHaveAttribute('src', /^\/p\/media\/[0-9a-f]{32}\/website\/img\/[0-9a-f]{16}\.jpg$/);
  await save(page);
  const logo = (await getSite()).content.topbar.logo as { id: string; url: string };
  expect(logo.url).toBe(await thumbnail.getAttribute('src'));
  // The Hub serves it, cached for a year.
  const served = await owner.context.request.get(`${A}${logo.url}`);
  expect(served.status()).toBe(200);
  expect(served.headers()['content-type']).toBe('image/jpeg');
  expect(served.headers()['cache-control']).toContain('immutable');
  await threeShots(page, 'F04', () => page.getByTestId('website-image-logo'), () => showView(page, 'Edit'));
  await page.getByTestId('website-image-logo-remove').click();
  await expect(page.getByTestId('website-image-logo-image')).toHaveCount(0);
  await save(page);
  expect((await getSite()).content.topbar.logo).toBeNull();
});

// flow: WEBSITE-F04
test('WEBSITE-F04: with the plan’s space full, an image is refused under its field with Files’ reason, and uploads once there is room', async () => {
  const { page } = owner;
  await reset(page);
  const before = psql("select state::text from base_hub where slug = 'a'");
  const listing = await api<{ space: { used_bytes: number } }>(owner.context, A, 'GET', '/files');
  expect(listing.status).toBe(200);
  // The space exactly as full as the store is now (a plan's space is never 0): any new file goes past it.
  const full = Math.max(listing.data.space.used_bytes, 1);
  psql(`update base_hub set state = state || '{\\"plan\\": {\\"max_storage_bytes\\": ${full}}}' where slug = 'a'`);
  try {
    // Files' own refusal of a new file is the sentence the website says (the same space, the same words).
    const byFiles = await api<{ error: { code: string; message: string } }>(owner.context, A, 'POST', '/files/upload', {
      folder: '',
      name: 'one more.txt',
      content_base64: Buffer.from('x').toString('base64'),
    });
    expect([byFiles.status, byFiles.data.error.code]).toEqual([409, 'base.file_no_space']);
    await openSection(page, 'topbar');
    const error = page.getByTestId('website-image-logo-error');
    // This run's own photos: one kept by an earlier run (the same file again) would take no more space.
    const run = Date.now().toString(36);
    let shown = 0;
    await threeShots(
      page,
      'F04-no-space',
      () => page.getByTestId('website-image-logo'),
      async () => {
        await showView(page, 'Edit');
        // A photo never kept before at each size; its own answer waited for, so the sentence read is never the one
        // left by the size before.
        const buffer = await photo(page, `Full ${run}-${(shown += 1)}`, 200);
        const answered = page.waitForResponse((r) => r.url().includes('/api/website/images') && r.request().method() === 'POST');
        await page.getByTestId('website-image-logo-file').setInputFiles({ name: 'logo.jpg', mimeType: 'image/jpeg', buffer });
        expect((await answered).status()).toBe(409);
        await expect(error).toHaveText(byFiles.data.error.message, { timeout: 15_000 });
        await expect(page.getByTestId('website-image-logo-image')).toHaveCount(0);
      },
      (label) => `FIX-HUB-WEBSITE-IMAGES-IGNORE-PLAN-STORAGE-CAP-${label}`,
    );
    expect((await getSite()).content.topbar.logo).toBeNull();
  } finally {
    psql(`update base_hub set state = '${before.replaceAll('"', '\\"')}' where slug = 'a'`);
  }
  // With room again, the same field takes it.
  await page.getByTestId('website-image-logo-file').setInputFiles({
    name: 'logo.jpg',
    mimeType: 'image/jpeg',
    buffer: await photo(page, 'Room', 200),
  });
  await expect(page.getByTestId('website-image-logo-image')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('website-image-logo-error')).toHaveCount(0);
  await page.getByTestId('website-image-logo-remove').click();
  await save(page);
});

// flow: WEBSITE-F05
test('WEBSITE-F05: the catalog shows Services’ offer by category with its prices, on the preview and on the page', async ({
  browser,
}) => {
  const { page } = owner;
  await reset(page);
  await openSection(page, 'catalog');
  await setToggle(page, 'website-show-catalog', true);
  await page.getByTestId('website-catalog-source').click();
  await page.locator('ion-select-popover ion-radio').filter({ hasText: 'Services' }).click();
  await expect(page.getByTestId('website-catalog-categories')).toBeVisible();
  await setToggle(page, 'website-catalog-prices', true);
  await save(page);
  expect((await getSite()).content.catalog).toMatchObject({ source: 'service', show_prices: true, category_ids: [] });
  const block = preview(page).locator('[data-ep-block="catalog"]');
  for (const name of ['Lunch menu', 'Tasting menu', 'Private dining room', 'Cooking class']) {
    await expect(block.locator('.card-title').filter({ hasText: name })).toHaveCount(1);
  }
  await expect(block).toContainText('€16.50');
  await threeShots(page, 'F05', () => page.getByTestId('website-catalog-source'), () => showView(page, 'Edit'));
  await publishApi();
  const { context, page: visiting } = await visitor(browser, { width: 390, height: 844 });
  await visiting.goto(`${A}/`);
  const catalog = visiting.locator('[data-ep-block="catalog"]');
  await expect(catalog.locator('.nav-pills .nav-link')).toHaveCount(2);
  await expect(catalog).toContainText('Lunch menu');
  await expect(catalog).toContainText('€16.50');
  await context.close();
});

// flow: WEBSITE-F06
test('WEBSITE-F06: the preview paints the draft beside the editor, at a computer’s or a phone’s width, never indexed', async () => {
  const { page } = owner;
  await reset(page);
  await expect(page.getByTestId('website-preview-frame')).toBeVisible();
  await expect(preview(page).getByRole('heading', { level: 1 })).toHaveText(HERO);
  await expect(preview(page).locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await page.getByTestId('website-preview-width').locator('ion-segment-button').filter({ hasText: 'Phone' }).click();
  await expect(page.locator('.wp-stage--mobile')).toBeVisible();
  await page.getByTestId('website-preview-reload').click();
  await expect(preview(page).locator('body[data-ep-template="classic"]')).toBeVisible();
  // Its own answer: framed by the hub only, never kept, no nonce.
  const answer = await owner.context.request.get(`${A}/api/website/site/preview`);
  expect(answer.status()).toBe(200);
  expect(answer.headers()['cache-control']).toBe('no-store');
  expect(answer.headers()['x-frame-options']).toBe('SAMEORIGIN');
  const csp = answer.headers()['content-security-policy'] ?? '';
  expect(csp).toContain("frame-ancestors 'self'");
  expect(csp).not.toContain('nonce-');
  // On a phone or a tablet the preview is a tab of its own.
  await threeShots(page, 'F06', () => page.getByTestId('website-preview-frame'), () => showView(page, 'Preview'));
  await page.setViewportSize({ width: 390, height: 844 });
  await showView(page, 'Preview');
  await expect(page.getByTestId('website-editor')).toBeHidden();
  await showView(page, 'Edit');
  await expect(page.getByTestId('website-editor')).toBeVisible();
  await page.setViewportSize(WIDE);
  await page.getByTestId('website-preview-width').locator('ion-segment-button').filter({ hasText: 'Computer' }).click();
});
