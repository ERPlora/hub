// flow: BASE-F142, COMBO-F14, INVENTORY-F30, INVENTORY-F31
// Every way the sheet of a photo field hands over its photo inside a window, on Android (BASE-F142): the window stays
// open with what was typed, nothing is asked, the address keeps the window's own and the photo is in its «Photo».
// Against the real Hub of `a`, in Chrome told it runs on Android, at the sizes each case was seen at:
//   - a set menu's «Edit details», nothing touched: «Photos» upright and «Device files» on its side; with its order
//     changed: «Photos» on its side (COMBO-F14);
//   - «New menu» with its name typed: «Photos», upright and on its side;
//   - a product with a photo, upright and on its side: «Change» › «Upload photo» › «Hub files» › an image of Files,
//     untouched and then with its description changed, «Device files» and «Photos» (INVENTORY-F31);
//   - the same product on a phone: «Change» opens the library, whose «Upload photo» › «Photos» brings the photo
//     (INVENTORY-F30, INVENTORY-F31);
//   - one window, the picker again and again: «Photos» with the photo given at once and once the step back landed,
//     «Device files» and «Hub files», the photo removed before each.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { afterADoubleTap } from './click-landing';
import { androidWithExplorer, option, PHOTO_FILE, photoFromPhotos, sheetOf, TABLET, windowKept } from './file-picker-helpers';
import { api } from './hub-api';
import { cleanInventory, createProduct, dialog, PHOTO_PNG, presentedDialog, productsReady, searchProducts, stamp } from './inventory-helpers';
import { login } from './login';
import { shown } from './page-on-view';
import { rowAction } from './service-helpers';
import { A } from './stack';

const ON_ITS_SIDE = { width: 1180, height: 820 };
const PHONE = { width: 390, height: 844 };
const RUN = stamp();
const MENUS = 'E2E Picker menu';
const FOLDER = `E2E picker windows ${RUN}`;
const IMAGE = `Foto ${RUN}.png`;
const MENU_PICKER = 'combo-menu-form-image-file';
const PRODUCT_PICKER = 'inventory-product-image-file';

type Way = (page: Page, picker: string) => Promise<void>;

const fromPhotos: Way = photoFromPhotos;

/** «Photos», with the photo given only once the sheet's step back has landed. */
const fromPhotosAfterTheStep: Way = async (page, picker) => {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), option(page, picker, 'photos').tap()]);
  await expect.poll(() => new URL(page.url()).searchParams.get('attach')).toBeNull();
  await chooser.setFiles({ name: 'later.png', mimeType: 'image/png', buffer: PHOTO_PNG });
};

/** «Device files»: the explorer answers with the spec's photo. */
const fromDevice: Way = (page, picker) => option(page, picker, 'device').tap();

/** «Hub files» › the image this file put in Files. */
const fromHubFiles: Way = async (page, picker) => {
  await option(page, picker, 'hub').tap();
  const files = page.locator('ion-modal[data-testid="hub-files"]:not(.overlay-hidden)');
  await expect(files).toBeVisible();
  await files.locator('[data-testid="hub-files-search"] input').fill(`Foto ${RUN}`);
  const row = files.locator('[data-testid^="hub-files-file-"]').filter({ hasText: IMAGE });
  await expect(row).toBeEnabled();
  await row.tap();
  await expect(files).toHaveCount(0);
};

/** Opens the sheet from `button` and takes the photo `way`. */
async function upload(page: Page, button: Locator, picker: string, way: Way): Promise<void> {
  await button.tap();
  await expect(sheetOf(page, picker)).toBeVisible();
  // The shell drops a second tap within half a second of the one that opened the sheet.
  await afterADoubleTap(page);
  await way(page, picker);
}

/** The photo read on the device is in the field's «Photo». */
const photoShown = (form: Locator, field: string) => expect(form.locator(`[data-testid=${field}-preview] img`)).toHaveAttribute('src', /^data:image\/png;base64,/);

let made: { id: string }[] = [];

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await login(page, A, '/files');
  expect((await api(context, A, 'POST', '/files/folder', { parent: '', name: FOLDER })).status, 'the folder of this run').toBeLessThan(300);
  const sent = await api(context, A, 'POST', '/files/upload', { folder: FOLDER, name: IMAGE, content_base64: PHOTO_PNG.toString('base64') });
  expect(sent.status, 'the photo in Files').toBeLessThan(300);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await login(page, A, '/files');
  await api(context, A, 'POST', '/files/delete', { path: FOLDER });
  for (const menu of made) await api(context, A, 'POST', '/combo/combos/delete', { id: menu.id });
  made = [];
  await context.close();
  cleanInventory();
});

async function menuThroughApi(context: BrowserContext, name: string): Promise<{ id: string; name: string }> {
  const menu = await api<{ id: string; name: string }>(context, A, 'POST', '/combo/combos', { name, price: 1350, tax_category_key: 'product.generic' });
  expect(menu.status, 'menu').toBe(201);
  made.push(menu.data);
  return menu.data;
}

async function editMenu(page: Page, menu: { id: string; name: string }): Promise<Locator> {
  await shown(page).locator('[data-testid=combo-menus-search] input').fill(menu.name);
  await expect(shown(page).locator(`[data-testid=combo-menus-row][data-id="${menu.id}"]`)).toBeVisible();
  await rowAction(page, 'combo-menus', menu.id, 'edit');
  const form = dialog(page, 'combo-menu-form');
  await expect(form).toBeVisible();
  return form;
}

/** A product with a library photo, open in its window «Editing product». */
async function editProductWithPhoto(page: Page, context: BrowserContext, label: string): Promise<Locator> {
  await login(page, A, '/inventory/products');
  const product = await createProduct(context, { name: `E2E picker ${label} ${RUN}`, sku: `E2E-PKW-${label}-${RUN}` });
  expect((await api(context, A, 'POST', '/inventory/products/image', { id: product.id, image: 'catalog:hospitality/cafe_con_leche' })).status).toBeLessThan(300);
  await productsReady(page);
  await searchProducts(page, product.sku);
  await rowAction(page, 'inventory-products', product.id, 'edit');
  const form = dialog(page, 'inventory-product-form');
  await expect(form.locator('[data-testid=inventory-product-image-preview] img')).toBeVisible();
  return form;
}

/** The library's «Upload photo», which «Change» opens over the product's window. */
const libraryUpload = (page: Page): Locator =>
  dialog(page, 'inventory-product-image-library-modal').locator('[data-testid=inventory-product-image-library-modal-upload]');

/** «Order on the menu list» changed before the photo: the window has something unsaved. */
const changeOrder = (form: Locator) => form.locator('[data-testid=combo-menu-form-sort_order] input').fill('5');

for (const [i, [way, size, take, touch]] of ([
  ['nothing touched › «Upload photo» › «Photos», upright', TABLET, fromPhotos, null],
  ['nothing touched › «Upload photo» › «Device files», on its side', ON_ITS_SIDE, fromDevice, null],
  ['its order changed › «Upload photo» › «Photos», on its side', ON_ITS_SIDE, fromPhotos, changeOrder],
] as const).entries()) {
  test(`COMBO-F14: «Edit details» of a menu, ${way}: the window stays with the photo`, async ({ browser }) => {
    const { context, page } = await androidWithExplorer(browser, size, PHOTO_FILE);
    try {
      await login(page, A, '/combo/menus');
      const menu = await menuThroughApi(context, `${MENUS} ${i} ${RUN}`);
      const form = await editMenu(page, menu);
      const address = page.url();
      if (touch) await touch(form);

      await upload(page, form.locator('[data-testid=combo-menu-form-image-upload]'), MENU_PICKER, take);

      await windowKept(page, form, address);
      await photoShown(form, 'combo-menu-form-image');
      if (touch) await expect(form.locator('[data-testid=combo-menu-form-sort_order] input')).toHaveValue('5');
    } finally {
      await context.close();
    }
  });
}

for (const [where, size] of [['upright', TABLET], ['on its side', ON_ITS_SIDE]] as const) {
  test(`COMBO-F14: «New menu» with its name typed › «Upload photo» › «Photos», ${where}: nothing asked, the name and the photo kept`, async ({ browser }) => {
    const { context, page } = await androidWithExplorer(browser, size, PHOTO_FILE);
    try {
      await login(page, A, '/combo/menus');
      const form = await presentedDialog(page, 'combo-menu-form', () => shown(page).locator('[data-testid=combo-menus-add]').tap());
      const name = `${MENUS} new ${size.width} ${RUN}`;
      await form.locator('[data-testid=combo-menu-form-name] input').fill(name);
      const address = page.url();

      await upload(page, form.locator('[data-testid=combo-menu-form-image-upload]'), MENU_PICKER, fromPhotos);

      await windowKept(page, form, address);
      await expect(form.locator('[data-testid=combo-menu-form-name] input')).toHaveValue(name);
      await photoShown(form, 'combo-menu-form-image');
    } finally {
      await context.close();
    }
  });
}

for (const [where, size] of [['upright', TABLET], ['on its side', ON_ITS_SIDE]] as const) {
  test(`INVENTORY-F31: a product with a photo, ${where} › «Change» › «Upload photo» › «Hub files», «Device files» and «Photos»: the window stays, untouched and with its description changed`, async ({ browser }) => {
    const { context, page } = await androidWithExplorer(browser, size, PHOTO_FILE);
    try {
      const form = await editProductWithPhoto(page, context, `CHG${size.width}`);
      const address = page.url();
      const description = form.locator('[data-testid=inventory-product-description] textarea');
      const changed = `Changed ${RUN}`;
      const ways: [string, Way, string][] = [
        ['«Hub files», untouched', fromHubFiles, ''],
        ['«Hub files», its description changed', fromHubFiles, changed],
        ['«Device files»', fromDevice, changed],
        ['«Photos»', fromPhotos, changed],
      ];
      for (const [way, take, typed] of ways) {
        if (typed) await description.fill(typed);
        await form.locator('[data-testid=inventory-product-image-change]').tap();

        await upload(page, libraryUpload(page), PRODUCT_PICKER, take);

        await windowKept(page, form, address);
        await photoShown(form, 'inventory-product-image');
        await expect(description, way).toHaveValue(typed);
      }
    } finally {
      await context.close();
    }
  });
}

test('INVENTORY-F30, INVENTORY-F31: on a phone, a product with a photo › «Change» › the library’s «Upload photo» › «Photos»: the window stays with the photo', async ({ browser }) => {
  const { context, page } = await androidWithExplorer(browser, PHONE, PHOTO_FILE);
  try {
    const form = await editProductWithPhoto(page, context, 'PHONE');
    const address = page.url();
    await form.locator('[data-testid=inventory-product-image-change]').tap();

    await upload(page, libraryUpload(page), PRODUCT_PICKER, fromPhotos);

    await windowKept(page, form, address);
    await expect(dialog(page, 'inventory-product-image-library-modal')).toBeHidden();
    await photoShown(form, 'inventory-product-image');
  } finally {
    await context.close();
  }
});

test('INVENTORY-F31: one window, back from the picker again and again, each way: never closed, never asked, the photo each time', async ({ browser }) => {
  const { context, page } = await androidWithExplorer(browser, TABLET, PHOTO_FILE);
  try {
    await login(page, A, '/inventory/products');
    await productsReady(page);
    const form = await presentedDialog(page, 'inventory-product-form', () => shown(page).locator('[data-testid=inventory-products-add]').tap());
    const name = `E2E picker again ${RUN}`;
    await form.locator('[data-testid=inventory-product-name] input').fill(name);
    await form.locator('[data-testid=inventory-product-price] input').fill('12.50');
    const address = page.url();
    const preview = form.locator('[data-testid=inventory-product-image-preview] img');
    const ways: [string, Way][] = [
      ['«Photos», the photo given at once', fromPhotos],
      ['«Device files»', fromDevice],
      ['«Photos», the photo given once the step back landed', fromPhotosAfterTheStep],
      ['«Hub files»', fromHubFiles],
      ['«Photos» once more', fromPhotos],
    ];
    for (const [way, take] of ways) {
      if (await preview.count()) {
        await form.locator('[data-testid=inventory-product-image-remove]').tap();
        await expect(preview, way).toHaveCount(0);
      }

      await upload(page, form.locator('[data-testid=inventory-product-image-upload]'), PRODUCT_PICKER, take);

      await windowKept(page, form, address);
      await expect(form.locator('[data-testid=inventory-product-name] input'), way).toHaveValue(name);
      await photoShown(form, 'inventory-product-image');
    }
  } finally {
    await context.close();
  }
});
