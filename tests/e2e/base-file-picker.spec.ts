// flow: BASE-F142, BASE-F05, SERVICE-F35, INVENTORY-F31
// Where a file comes from, on Android: Chrome is told it runs on an Android tablet (its user agent and a touch screen)
// against the real Hub of `a`, no doubles but the device's own explorer, which no browser without a window can open:
//   - support's message box (any file): «Take photo», «Photos», «Hub files» and «Device files», each opening its picker
//     with its own `accept` and `capture`; «Device files» opens the explorer on every file; «Hub files» hands over a
//     file uploaded to Files;
//   - a product's photo (images only): the same four;
//   - importing customers (a spreadsheet): only «Hub files» and «Device files»;
//   - the sheet closes with «Cancel», a tap outside and Back, each time back on the same screen;
//   - over a window (a service's, a product's), choosing «Photos» or closing the sheet or the Hub files window in any
//     way leaves the window open, with what was typed and nothing asked, and the photo chosen in its «Photo»;
//   - inside the installed app (its user agent), the same four, with «Take photo» on the field its web view opens as the
//     camera: exactly `image/*` with `capture`. That the device's camera opens and its photo arrives needs a real one;
//   - on a computer there is no sheet: the button opens the file picker straight away.
import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { afterADoubleTap } from './click-landing';
import { customersReady } from './customer-helpers';
import { api } from './hub-api';
import { createProduct, dialog, PHOTO_PNG, presentedDialog, productRow, productsReady, searchProducts, stamp } from './inventory-helpers';
import { login } from './login';
import { horizontalOverflow, shown, testid } from './page-on-view';
import { cleanUp, editServiceForm, named, post, rowAction } from './service-helpers';
import { noQuestion } from './unsaved-back-helpers';
import { THREE_SIZES } from './screen';
import { A } from './stack';

const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/154.0.0.0 Safari/537.36';
/** What the app's web view adds to its user agent: how the Hub tells it runs inside the installed app. */
const INSTALLED_APP = `${ANDROID} ERPloraApp/1.1.44`;
const TABLET = { width: 820, height: 1180 };
const RUN = stamp();
const FOLDER = `E2E picker ${RUN}`;
const INVOICE = `Factura Makro ${RUN}.pdf`;
const DEVICE_HINT = /Opens full screen\. Use Back to return without choosing\.|Se abre a pantalla completa\. Para volver sin elegir, usa Atrás\./;

/** A tablet with Android: the explorer of `showOpenFilePicker` answers with `notes.txt` and says what it was asked. */
async function androidTablet(browser: Browser, viewport = TABLET, userAgent = ANDROID): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ userAgent, hasTouch: true, viewport });
  await context.addInitScript(() => {
    Object.assign(window, {
      showOpenFilePicker: (options: unknown) => {
        (window as unknown as { explorerAsked: unknown[] }).explorerAsked ??= [];
        (window as unknown as { explorerAsked: unknown[] }).explorerAsked.push(options);
        return Promise.resolve([{ getFile: () => Promise.resolve(new File(['notes'], 'notes.txt', { type: 'text/plain' })) }]);
      },
    });
  });
  return { context, page: await context.newPage() };
}

const sheetOf = (page: Page, picker: string): Locator => page.locator(`ion-modal[data-testid="${picker}-sheet"]:not(.overlay-hidden)`);
const option = (page: Page, picker: string, key: string): Locator => sheetOf(page, picker).locator(`[data-testid="${picker}-option-${key}"]`);

async function offered(page: Page, picker: string): Promise<string[]> {
  const sheet = sheetOf(page, picker);
  await expect(sheet).toBeVisible();
  const keys = await sheet.locator('[data-testid^="' + picker + '-option-"]').evaluateAll((rows) => rows.map((row) => row.getAttribute('data-testid') ?? ''));
  return keys.map((key) => key.slice(`${picker}-option-`.length));
}

/** Taps `key` in the sheet: the picker it opens, with what it was asked for. */
async function chooserOf(page: Page, picker: string, key: string): Promise<{ accept: string | null; capture: string | null; multiple: boolean }> {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), option(page, picker, key).tap()]);
  const field = chooser.element();
  return { accept: await field.getAttribute('accept'), capture: await field.getAttribute('capture'), multiple: chooser.isMultiple() };
}

async function explorerAsked(page: Page): Promise<unknown[]> {
  return page.evaluate(() => (window as unknown as { explorerAsked?: unknown[] }).explorerAsked ?? []);
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await login(page, A, '/files');
  const made = await api(context, A, 'POST', '/files/folder', { parent: '', name: FOLDER });
  expect(made.status, 'the folder of this run').toBeLessThan(300);
  const sent = await api(context, A, 'POST', '/files/upload', { folder: FOLDER, name: INVOICE, content_base64: Buffer.from('%PDF-1.4 e2e').toString('base64') });
  expect(sent.status, 'the invoice of this run').toBeLessThan(300);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await login(page, A, '/files');
  await api(context, A, 'POST', '/files/delete', { path: FOLDER });
  await context.close();
});

test('support’s message box: the four places, each opening its own picker, and the Hub’s file handed over', async ({ browser }) => {
  const { context, page } = await androidTablet(browser);
  const picker = 'support-chat-attach-input';
  try {
    await login(page, A, '/support');
    const attach = testid(page, 'support-chat-attach');
    await attach.tap();
    expect(await offered(page, picker)).toEqual(['camera', 'photos', 'hub', 'device']);
    await expect(option(page, picker, 'device')).toContainText(DEVICE_HINT);
    expect(new URL(page.url()).searchParams.get('attach')).toBe('1');

    expect(await chooserOf(page, picker, 'camera')).toEqual({ accept: 'image/*', capture: 'environment', multiple: false });
    await expect(sheetOf(page, picker)).toHaveCount(0);
    await attach.tap();
    expect(await chooserOf(page, picker, 'photos')).toEqual({ accept: 'image/*', capture: null, multiple: true });

    await attach.tap();
    await option(page, picker, 'device').tap();
    await expect.poll(() => explorerAsked(page)).toEqual([{ multiple: true }]);
    await expect(page.getByText('notes.txt')).toBeVisible();

    await attach.tap();
    await option(page, picker, 'hub').tap();
    const window = page.locator('ion-modal[data-testid="hub-files"]:not(.overlay-hidden)');
    await expect(window).toBeVisible();
    await window.locator('[data-testid="hub-files-search"] input').fill(`Makro ${RUN}`);
    const row = window.locator('[data-testid^="hub-files-file-"]').filter({ hasText: INVOICE });
    await expect(row).toBeEnabled();
    await row.tap();
    await expect(window).toHaveCount(0);
    await expect(page.getByText(INVOICE)).toBeVisible();
    await expect.poll(() => new URL(page.url()).searchParams.get('attach')).toBeNull();
    await expect(page).toHaveURL(`${A}/support`);
  } finally {
    await context.close();
  }
});

for (const size of THREE_SIZES) {
  test(`inside the installed app at ${size.width}: «Take photo» comes first and asks for the camera`, async ({ browser }) => {
    const { context, page } = await androidTablet(browser, size, INSTALLED_APP);
    const picker = 'support-chat-attach-input';
    try {
      await login(page, A, '/support');
      await expect(page.locator('html')).toHaveAttribute('data-surface', 'mobile');
      await testid(page, 'support-chat-attach').tap();
      expect(await offered(page, picker)).toEqual(['camera', 'photos', 'hub', 'device']);
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
      await capture(page, `BASE-F142-app-sheet-${size.width}x${size.height}`);
      expect(await chooserOf(page, picker, 'camera')).toEqual({ accept: 'image/*', capture: 'environment', multiple: false });
    } finally {
      await context.close();
    }
  });
}

test('the sheet closes with «Cancel», a tap outside and Back, back on the same screen each time', async ({ browser }) => {
  const { context, page } = await androidTablet(browser);
  const picker = 'support-chat-attach-input';
  try {
    await login(page, A, '/support');
    const attach = testid(page, 'support-chat-attach');
    const closesBackHere = async (close: () => Promise<unknown>) => {
      await attach.tap();
      await expect(sheetOf(page, picker)).toBeVisible();
      // The shell drops a second tap within half a second of the one that opened the sheet.
      await afterADoubleTap(page);
      await close();
      await expect(sheetOf(page, picker)).toHaveCount(0);
      await expect(page).toHaveURL(`${A}/support`);
      await expect(attach).toBeVisible();
    };
    await closesBackHere(() => sheetOf(page, picker).locator(`[data-testid="${picker}-cancel"]`).tap());
    // A tap on the dimmed page above the sheet: Ionic's backdrop dismisses on its click.
    await closesBackHere(() => page.mouse.click(TABLET.width / 2, 40));
    await closesBackHere(() => page.goBack());
  } finally {
    await context.close();
  }
});

test('a product’s photo takes images: the four places, and «Device files» opens the explorer', async ({ browser }) => {
  const { context, page } = await androidTablet(browser);
  const picker = 'inventory-product-image-file';
  try {
    await login(page, A, '/inventory/products');
    const product = await createProduct(context, { name: `E2E picker ${RUN}`, sku: `E2E-PICK-${RUN}` });
    await productsReady(page);
    await searchProducts(page, product.sku);
    await expect(productRow(page, product.sku)).toBeVisible();
    await rowAction(page, 'inventory-products', product.id, 'edit');
    const form = dialog(page, 'inventory-product-form');
    await form.locator('[data-testid="inventory-product-image-upload"]').tap();
    expect(await offered(page, picker)).toEqual(['camera', 'photos', 'hub', 'device']);
    await option(page, picker, 'device').tap();
    await expect.poll(() => explorerAsked(page)).toEqual([{ multiple: false }]);
    expect((await api(context, A, 'POST', '/inventory/products/delete', { id: product.id })).status).toBeLessThan(300);
  } finally {
    await context.close();
  }
});

/** Taps «Photos» in the sheet and gives it a photo, as Android's photo picker does. */
async function photoFromPhotos(page: Page, picker: string): Promise<void> {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), option(page, picker, 'photos').tap()]);
  await chooser.setFiles({ name: 'mechas.png', mimeType: 'image/png', buffer: PHOTO_PNG });
}

/** The window is still open, nothing was asked, the picker's step left the address and the window kept its own. */
async function windowKept(page: Page, form: Locator, address: string): Promise<void> {
  await expect.poll(() => new URL(page.url()).searchParams.get('attach')).toBeNull();
  await noQuestion(page);
  await expect(form).toBeVisible();
  expect(page.url()).toBe(address);
}

async function newService(page: Page, name: string): Promise<Locator> {
  await login(page, A, '/service/services');
  const form = await presentedDialog(page, 'service-form', () => shown(page).locator('[data-testid=service-services-add]').tap());
  await form.locator('[data-testid=service-form-name] input').fill(name);
  return form;
}

test.describe('the picker over a window (SERVICE-F35, INVENTORY-F31)', () => {
  test.afterAll(() => cleanUp());

  test('editing a service with a library photo: «Change» › «Upload photo» › «Photos» keeps the window and shows the photo', async ({ browser }) => {
    const { context, page } = await androidTablet(browser);
    const picker = 'service-form-image-file';
    try {
      await login(page, A, '/service/services');
      const service = await post<{ id: string; name: string }>(context, '/service/services', { name: named('Mechas'), price: 4500, tax_category_key: 'service.generic' });
      expect((await api(context, A, 'POST', '/service/services/image', { id: service.id, image: 'catalog:beauty_hair/mechas' })).status).toBeLessThan(300);
      const form = await editServiceForm(page, service);
      const address = page.url();
      await form.locator('[data-testid=service-form-image-change]').tap();
      const library = dialog(page, 'service-form-image-library-modal');
      await library.locator('[data-testid=service-form-image-library-modal-upload]').tap();
      await expect(sheetOf(page, picker)).toBeVisible();

      await photoFromPhotos(page, picker);

      await windowKept(page, form, address);
      await expect(form.locator('[data-testid=service-form-image-preview] img')).toHaveAttribute('src', /^data:image\/png;base64,/);
    } finally {
      await context.close();
    }
  });

  test('a new service with its name typed: «Upload photo» › «Photos» asks nothing and keeps the name and the photo', async ({ browser }) => {
    const { context, page } = await androidTablet(browser);
    const picker = 'service-form-image-file';
    try {
      const name = named('Corte');
      const form = await newService(page, name);
      const address = page.url();
      await form.locator('[data-testid=service-form-image-upload]').tap();

      await photoFromPhotos(page, picker);

      await windowKept(page, form, address);
      await expect(form.locator('[data-testid=service-form-name] input')).toHaveValue(name);
      await expect(form.locator('[data-testid=service-form-image-preview] img')).toHaveAttribute('src', /^data:image\/png;base64,/);
      for (const size of THREE_SIZES) {
        await page.setViewportSize(size);
        await form.locator('[data-testid=service-form-image-preview]').scrollIntoViewIfNeeded();
        await capture(page, `SERVICE-F35-photo-kept-${size.width}x${size.height}`);
      }
    } finally {
      await context.close();
    }
  });

  test('a new product with its name typed: «Upload photo» › «Photos» asks nothing and keeps the name and the photo', async ({ browser }) => {
    const { context, page } = await androidTablet(browser);
    const picker = 'inventory-product-image-file';
    try {
      await login(page, A, '/inventory/products');
      await productsReady(page);
      const form = await presentedDialog(page, 'inventory-product-form', () => shown(page).locator('[data-testid=inventory-products-add]').tap());
      const name = `E2E photo ${RUN}`;
      await form.locator('[data-testid=inventory-product-name] input').fill(name);
      const address = page.url();
      await form.locator('[data-testid=inventory-product-image-upload]').tap();

      await photoFromPhotos(page, picker);

      await windowKept(page, form, address);
      await expect(form.locator('[data-testid=inventory-product-name] input')).toHaveValue(name);
      await expect(form.locator('[data-testid=inventory-product-image-preview] img')).toHaveAttribute('src', /^data:image\/png;base64,/);
    } finally {
      await context.close();
    }
  });

  test('«Cancel», Back and the Hub files window closed with a tap outside leave the window as it was', async ({ browser }) => {
    const { context, page } = await androidTablet(browser);
    const picker = 'service-form-image-file';
    try {
      const name = named('Peinado');
      const form = await newService(page, name);
      const address = page.url();
      const upload = form.locator('[data-testid=service-form-image-upload]');
      const ways: [string, () => Promise<unknown>][] = [
        ['«Cancel»', () => sheetOf(page, picker).locator(`[data-testid="${picker}-cancel"]`).tap()],
        ['Back', () => page.goBack({ waitUntil: 'commit' })],
        [
          'the Hub files window, closed with a tap outside',
          async () => {
            await option(page, picker, 'hub').tap();
            const files = page.locator('ion-modal[data-testid="hub-files"]:not(.overlay-hidden)');
            await expect(files).toBeVisible();
            await afterADoubleTap(page);
            // Beside the window, which takes the whole height of the tablet.
            await page.mouse.click(40, TABLET.height / 2);
            await expect(files).toHaveCount(0);
          },
        ],
      ];
      for (const [way, close] of ways) {
        await upload.tap();
        await expect(sheetOf(page, picker), way).toBeVisible();
        await afterADoubleTap(page);
        await close();
        await windowKept(page, form, address);
        await expect(form.locator('[data-testid=service-form-name] input'), way).toHaveValue(name);
      }
    } finally {
      await context.close();
    }
  });
});

test('importing customers takes a spreadsheet: only the Hub’s files and the device’s, whose explorer filters it', async ({ browser }) => {
  const { context, page } = await androidTablet(browser);
  const picker = 'customer-list-import-file';
  try {
    await login(page, A, '/customer/customers');
    await customersReady(page);
    await testid(page, 'customer-list-import').tap();
    expect(await offered(page, picker)).toEqual(['hub', 'device']);
    expect(await chooserOf(page, picker, 'device')).toEqual({ accept: '.csv,.xlsx', capture: null, multiple: false });
    expect(await explorerAsked(page)).toEqual([]);
  } finally {
    await context.close();
  }
});

test('on a computer there is no sheet: «Import» opens the file picker straight away', async ({ page }) => {
  await login(page, A, '/customer/customers');
  await customersReady(page);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), testid(page, 'customer-list-import').click()]);
  expect(await chooser.element().getAttribute('accept')).toBe('.csv,.xlsx');
  await expect(page.locator('ion-modal[data-testid="customer-list-import-file-sheet"]:not(.overlay-hidden)')).toHaveCount(0);
});

for (const size of [{ width: 390, height: 844 }, TABLET, { width: 1280, height: 800 }]) {
  test(`at ${size.width}: the sheet and the Hub files window fit, with nothing cut`, async ({ browser }) => {
    const { context, page } = await androidTablet(browser, size);
    const picker = 'support-chat-attach-input';
    try {
      await login(page, A, '/support');
      await testid(page, 'support-chat-attach').tap();
      const hint = option(page, picker, 'device').locator('.file-picker-sheet__hint');
      await expect(hint).toBeVisible();
      // The hint wraps instead of being cut: its whole text fits its box.
      expect(await hint.evaluate((line) => line.scrollWidth <= line.clientWidth)).toBe(true);
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
      await capture(page, `BASE-F142-sheet-${size.width}x${size.height}`);
      await option(page, picker, 'hub').tap();
      const window = page.locator('ion-modal[data-testid="hub-files"]:not(.overlay-hidden)');
      await expect(window.locator('[data-testid^="hub-files-folder-"]').first()).toBeVisible();
      await expect(window.locator('[data-testid="hub-files-close"]')).toBeInViewport();
      await capture(page, `BASE-F142-hub-files-${size.width}x${size.height}`);
    } finally {
      await context.close();
    }
  });
}
