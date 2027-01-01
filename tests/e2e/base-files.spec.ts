// The stack keeps the files on disk (`MEDIA_ROOT`); every test starts and ends with the business's files emptied
// through the product's own operations. «Space» also counts what the apps keep in the hub's store (the website's
// images of an earlier spec), which no test of Files empties: each reads it first and expects it on screen.
import { expect, type Page, test } from '@playwright/test';

import { shot } from './captures';
import { api } from './hub-api';
import { hostPage } from './login';
import { horizontalOverflow, shown, testid } from './page-on-view';
import { psql } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { A, B } from './stack';
import { untilStill } from './still';
import { formatSize } from '../../base/frontend/lib/files';
import { act, contrast, dialog, item, type Listing, NOTE, PNG, png, upload, usedBytes, VIEWPORTS, wipe } from './base-files-helpers';
import { dismissToasts, readableToasts, toastSaying } from './toast-helpers';
import { discardChanges } from './unsaved-back-helpers';

test.describe.configure({ mode: 'serial' });

/** The capture of a flow, once the screen settled. */
async function snap(page: Page, key: string, width: number): Promise<void> {
  // The pointer rests where the last click was: an iOS outline button under it is drawn at 60 % (hover).
  await page.mouse.move(0, 0);
  await expect(shown(page).locator('[data-testid="files-loading"]:visible')).toHaveCount(0);
  await untilStill(page);
  const overflow = await horizontalOverflow(page);
  expect(overflow, `${key} at ${width}: no sideways scroll`).toBeLessThanOrEqual(0);
  await page.screenshot({ path: shot(`APP-BASE-8-${key}-${width}`) });
}

for (const [label, viewport] of Object.entries(VIEWPORTS)) {
  const width = Number(label);
  const narrow = width < 768;

  test(`see, make a folder and upload at ${width}`, async ({ browser }) => {
    const { context, page } = await hostPage(browser, A, { viewport, next: '/' });
    try {
      await wipe(context, A);
      // «Files» is in the side menu (behind the menu button on a narrow screen: the address then).
      if (width >= 1440) {
        await page.locator('[data-testid="nav-files"]').first().click();
        await expect(page).toHaveURL(`${A}/files`);
      } else {
        await page.goto(`${A}/files`);
      }
      await expect(testid(page, 'files-empty')).toContainText('No files');
      await expect(testid(page, 'files-empty')).toContainText('Upload a file or drag it here.');
      // No file of the business; what its apps keep (an earlier spec's website images) is used space all the same.
      await expect(testid(page, 'files-space')).toHaveText(
        `Space: ${formatSize(await usedBytes(context, A), 'en')} used · No limit`,
      );
      // The tree is content of the page: on the left from a tablet up, a «Folders» selector on a phone.
      await expect(testid(page, 'files-tree')).toBeVisible({ visible: !narrow });
      await expect(testid(page, 'files-folder-select')).toBeVisible({ visible: narrow });
      await snap(page, 'BASE-G82-empty', width);

      // A new folder, asked by its name.
      await testid(page, 'files-new-folder').click();
      const folderDialog = dialog(page, 'files-new-folder-dialog');
      await expect(folderDialog).toBeVisible();
      await folderDialog.locator('[data-testid="files-new-folder-name"] input').fill('Invoices');
      await folderDialog.locator('[data-testid="files-new-folder-dialog-submit"]').click();
      await expect(toastSaying(page, 'Folder created.')).toBeVisible();
      await expect(item(page, 'Invoices')).toHaveAttribute('data-kind', 'folder');

      // Two files uploaded at the top; a third with a taken name keeps «name (1).ext».
      await upload(page, [
        { name: 'logo.png', mimeType: 'image/png', buffer: PNG },
        { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from(NOTE) },
      ]);
      await expect(toastSaying(page, 'Files uploaded.')).toBeVisible();
      await expect(item(page, 'logo.png')).toBeVisible();
      await expect(item(page, 'notes.txt')).toBeVisible();
      await upload(page, [{ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('again') }]);
      await expect(toastSaying(page, 'Uploaded as “notes (1).txt”: there was already one with that name.')).toBeVisible();
      await expect(item(page, 'notes (1).txt')).toBeVisible();

      // A program is refused, and the notice says why, never a code.
      await upload(page, [{ name: 'setup.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('MZ') }]);
      await expect(
        toastSaying(page, 'Could not upload “setup.exe”: Programs (.exe) can\'t be kept in Files: they could harm whoever opens them.'),
      ).toBeVisible();
      await expect(item(page, 'setup.exe')).toHaveCount(0);

      // A long name wraps inside its card, and every card of the row keeps its icon at the top.
      const long = 'supplier price list for the second quarter of the year.csv';
      await upload(page, [{ name: long, mimeType: 'text/csv', buffer: Buffer.from('item;price\nflour;12\n') }]);
      await expect(item(page, long)).toBeVisible();
      const icons = await shown(page)
        .locator('[data-item]')
        .evaluateAll((cards) =>
          cards.map((card) => ({
            row: Math.round(card.getBoundingClientRect().top),
            icon: Math.round(card.querySelector('.files-item-icon')!.getBoundingClientRect().top),
          })),
        );
      for (const { row, icon } of icons) {
        expect(icon, `the icon of a card at ${row}`).toBe(icons.find((other) => other.row === row)!.icon);
      }

      // Folders first, then the files; «Space» counts what is kept.
      await expect(shown(page).locator('[data-item]')).toHaveCount(5);
      await expect(shown(page).locator('[data-item]').first()).toHaveAttribute('data-kind', 'folder');
      await expect(testid(page, 'files-space')).toHaveText(
        `Space: ${formatSize(await usedBytes(context, A), 'en')} used · No limit`,
      );
      // The open folder stands out in the tree and stays readable.
      if (!narrow) expect(await contrast(testid(page, 'files-root'))).toBeGreaterThanOrEqual(4.5);
      await snap(page, 'BASE-G82', width);

      // The list shows each file's size and when it changed.
      await testid(page, 'files-view-list').click();
      await expect(testid(page, 'files-items')).toHaveClass(/files-list/);
      await expect(item(page, 'notes.txt')).toContainText(`${NOTE.length} B ·`);
      // Each name whole, on as many lines as it needs: its end is what tells two similar files apart; the size
      // and the date under it on a phone, beside it from a tablet up.
      const rows = await shown(page)
        .locator('[data-item]')
        .evaluateAll((items) =>
          items.map((row) => {
            const name = row.querySelector<HTMLElement>('.files-item-name')!;
            const meta = row.querySelector<HTMLElement>('.files-item-meta')!.getBoundingClientRect();
            const extension = row.querySelector<HTMLElement>('.files-item-ext');
            const box = name.getBoundingClientRect();
            return {
              item: row.getAttribute('data-item'),
              whole: [name, ...name.querySelectorAll<HTMLElement>('*')].every((part) => part.scrollWidth <= part.clientWidth + 1 || getComputedStyle(part).overflow === 'visible'),
              extensionWhole:
                !extension ||
                (extension.scrollWidth <= extension.clientWidth + 1 &&
                  extension.getBoundingClientRect().right <= row.getBoundingClientRect().right),
              metaBelow: meta.top >= box.bottom - 1,
            };
          }),
        );
      for (const row of rows) {
        expect(row.whole, `${row.item} at ${width}: its name whole`).toBe(true);
        expect(row.extensionWhole, `${row.item} at ${width}: its extension whole`).toBe(true);
        expect(row.metaBelow, `${row.item} at ${width}: size and date ${width <= 600 ? 'under' : 'beside'} the name`).toBe(
          width <= 600,
        );
      }
      await snap(page, 'BASE-G82-list', width);
      await testid(page, 'files-view-grid').click();

      // Into the folder: its path, and back to the top from the path.
      if (narrow) {
        await testid(page, 'files-folder-select').locator('ion-select').click();
        await page.locator('ion-popover ion-select-option, ion-popover ion-radio').filter({ hasText: 'Invoices' }).first().click();
      } else {
        await testid(page, 'files-tree').getByRole('button', { name: 'Invoices' }).click();
      }
      await expect(page).toHaveURL(`${A}/files?folder=Invoices`);
      await expect(shown(page).locator('.files-crumbs [data-crumb="Invoices"]')).toHaveAttribute('aria-current', 'true');
      await expect(testid(page, 'files-empty')).toBeVisible();
      if (!narrow) {
        const open = testid(page, 'files-tree').locator('[aria-current="true"]');
        await expect(open).toHaveText('Invoices');
        expect(await contrast(open)).toBeGreaterThanOrEqual(4.5);
      }
      await upload(page, [{ name: 'march.txt', mimeType: 'text/plain', buffer: Buffer.from('March') }]);
      await expect(item(page, 'Invoices/march.txt')).toBeVisible();
      await snap(page, 'BASE-G83', width);

      // The search looks in the open folder.
      await shown(page).locator('.files-crumbs [data-crumb=""]').click();
      await expect(page).toHaveURL(`${A}/files`);
      await testid(page, 'files-search').locator('input').fill('note');
      await expect(shown(page).locator('[data-item]')).toHaveCount(2);
      await testid(page, 'files-search').locator('input').fill('nothing like it');
      await expect(testid(page, 'files-no-match')).toHaveText('No file in this folder matches “nothing like it”.');

      // Two notices in a row never cover each other: the second comes in front of the first, and it reads whole. From
      // here the server answers late, as on a slow connection: the next file is chosen once this refusal is on screen,
      // because a file chosen while an upload is still running joins it, and the two would end in a single notice. The
      // notices of the uploads above leave first: the refusal of the first «setup.exe» lasts five seconds and would pass
      // for this one.
      await dismissToasts(page);
      await page.route('**/api/files/upload', async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 500));
        await route.continue();
      });
      const refused = toastSaying(page, 'Could not upload “setup.exe”');
      await upload(page, [{ name: 'setup.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('MZ') }]);
      await expect(refused).toBeVisible();
      await upload(page, [{ name: 'later.txt', mimeType: 'text/plain', buffer: Buffer.from('later') }]);
      const kept = toastSaying(page, 'Files uploaded.');
      await expect(kept).toBeVisible();
      // What is painted with the pointer off the stack (over it, the stack opens into a list): one notice, the last;
      // the one before waits behind it with its words hidden, never showing through.
      await page.mouse.move(0, 0);
      await expect.poll(() => readableToasts(page)).toEqual(['Files uploaded.']);
      await expect(kept).toBeInViewport({ ratio: 1 });
      await untilStill(page);
      await page.screenshot({ path: shot(`APP-BASE-8-BASE-G83-notices-${width}`) });

      // A batch with a file kept and one refused: one notice, its sentences one after the other on one line
      // (a notice paints a line break as a bare space), what was kept first and the refusal with its reason.
      await upload(page, [
        { name: 'kept.txt', mimeType: 'text/plain', buffer: Buffer.from('kept') },
        { name: 'virus.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('MZ') },
      ]);
      const both = "Files uploaded. Could not upload “virus.exe”: Programs (.exe) can't be kept in Files: they could harm whoever opens them.";
      await expect.poll(() => readableToasts(page)).toEqual([both]);
      await expect(toastSaying(page, both)).toBeInViewport({ ratio: 1 });
      await page.mouse.move(0, 0);
      await untilStill(page);
      await page.screenshot({ path: shot(`APP-BASE-8-BASE-G83-batch-notice-${width}`) });
    } finally {
      await wipe(context, A).catch(() => undefined);
      await context.close();
    }
  });

  test(`open and download at ${width}`, async ({ browser }) => {
    const { context, page } = await hostPage(browser, A, { viewport, next: '/files' });
    try {
      await wipe(context, A);
      await upload(page, [
        { name: 'logo.png', mimeType: 'image/png', buffer: PNG },
        { name: 'tall.png', mimeType: 'image/png', buffer: png(300, 3000) },
        { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from(NOTE) },
      ]);
      await expect(item(page, 'notes.txt')).toBeVisible();

      // An image, shown by the hub's own address, never larger than itself; closed, back to the folder.
      await item(page, 'logo.png').locator('[data-testid="files-item-main"]').click();
      const preview = page.locator('[data-testid="file-preview"]').last();
      await expect(preview.locator('[data-testid="file-preview-title"]')).toHaveText('logo.png');
      await expect(preview.locator('[data-testid="file-preview-image"]')).toHaveAttribute('src', /^\/api\/files\/raw\?/);
      await expect
        .poll(() => preview.locator('[data-testid="file-preview-image"]').evaluate((img: HTMLImageElement) => img.naturalWidth))
        .toBe(1);
      const image = preview.locator('[data-testid="file-preview-image"]');
      await expect(image).toBeVisible();
      await expect.poll(() => image.evaluate((img) => img.getBoundingClientRect().width)).toBe(1);
      await preview.locator('[data-testid="file-preview-close"]').click();
      await expect(preview).toBeHidden();

      // A tall one fits whole in the viewer, as Drive's does; «Zoom in» makes it larger than that.
      await item(page, 'tall.png').locator('[data-testid="files-item-main"]').click();
      await expect(preview.locator('[data-testid="file-preview-title"]')).toHaveText('tall.png');
      await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalHeight)).toBe(3000);
      await expect(image).toBeVisible();
      const body = preview.locator('.file-preview-body');
      // Until the viewer is presented whole, a box may not be there yet: asked again, never taken as a fit.
      await expect
        .poll(async () => {
          const [picture, viewer] = [await image.boundingBox(), await body.boundingBox()];
          return Boolean(picture && viewer && picture.height > 0 && picture.height <= viewer.height);
        })
        .toBe(true);
      expect(await body.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);
      const fitted = (await image.boundingBox())!.width;
      await untilStill(page);
      await page.screenshot({ path: shot(`APP-BASE-8-BASE-G84-image-${width}`) });
      await preview.locator('[data-testid="file-preview-zoom-in"]').click();
      await expect.poll(async () => (await image.boundingBox())?.width ?? 0).toBeCloseTo(fitted * 1.25, 0);
      await preview.locator('[data-testid="file-preview-close"]').click();
      await expect(preview).toBeHidden();

      // A text, read in the preview.
      await act(page, 'notes.txt', 'open');
      await expect(preview.locator('[data-testid="file-preview-text"]')).toContainText('Pay the supplier on Friday.');
      await untilStill(page);
      await page.screenshot({ path: shot(`APP-BASE-8-BASE-G84-${width}`) });

      // Downloaded with its name, from the preview.
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        preview.locator('[data-testid="file-preview-download"]').click(),
      ]);
      expect(download.suggestedFilename()).toBe('notes.txt');
      await preview.locator('[data-testid="file-preview-close"]').click();

      // Private: never kept by a cache, an attachment unless shown, sandboxed.
      const raw = await context.request.get(`${A}/api/files/raw?path=notes.txt`);
      expect(raw.status()).toBe(200);
      expect(raw.headers()['cache-control']).toBe('private, no-store');
      expect(raw.headers()['content-disposition']).toBe("attachment; filename*=UTF-8''notes.txt");
      expect(raw.headers()['content-security-policy']).toContain('sandbox');
      expect(await raw.text()).toBe(NOTE);
    } finally {
      await wipe(context, A).catch(() => undefined);
      await context.close();
    }
  });

  test(`rename, move and delete at ${width}`, async ({ browser }) => {
    const { context, page } = await hostPage(browser, A, { viewport, next: '/files' });
    try {
      await wipe(context, A);
      for (const name of ['Invoices', 'Contracts']) {
        expect((await api(context, A, 'POST', '/files/folder', { parent: '', name })).status).toBe(200);
      }
      await upload(page, [{ name: 'march.txt', mimeType: 'text/plain', buffer: Buffer.from('March') }]);
      await expect(item(page, 'march.txt')).toBeVisible();

      // Renamed by its new name.
      await act(page, 'march.txt', 'rename');
      const renameDialog = dialog(page, 'files-rename-dialog');
      await expect(renameDialog.locator('[data-testid="files-rename-name"] input')).toHaveValue('march.txt');
      await renameDialog.locator('[data-testid="files-rename-name"] input').fill('april.txt');
      await renameDialog.locator('[data-testid="files-rename-dialog-submit"]').click();
      await expect(toastSaying(page, 'Renamed.')).toBeVisible();
      await expect(item(page, 'april.txt')).toBeVisible();
      await expect(item(page, 'march.txt')).toHaveCount(0);

      // A taken name is refused with its sentence, once, under the name, and the dialog stays.
      await act(page, 'april.txt', 'rename');
      await renameDialog.locator('[data-testid="files-rename-name"] input').fill('Invoices');
      await renameDialog.locator('[data-testid="files-rename-dialog-submit"]').click();
      const taken = renameDialog.locator('[data-testid="files-rename-name"] .error-text');
      await expect(taken).toHaveText('There is already a file or folder with that name here.');
      await expect(renameDialog.locator('[data-testid="files-rename-dialog-error"]')).toHaveCount(0);
      // Another name takes the reason away at once, before «Save».
      await renameDialog.locator('[data-testid="files-rename-name"] input').fill('Invoices 2');
      await expect(taken).toBeHidden();
      // «Cancel» with what was typed asks first, and the person discards it.
      await discardChanges(page, () => renameDialog.locator('[data-testid="files-rename-dialog-cancel"]').click());

      // Moved into a folder; the notice names it.
      await act(page, 'april.txt', 'move');
      const moveDialog = dialog(page, 'files-move-dialog');
      await expect(moveDialog).toContainText('Move “april.txt”');
      await moveDialog.locator('[data-testid="files-move-option"][data-to="Invoices"]').click();
      await expect(moveDialog.locator('[data-testid="files-move-option"][data-to="Invoices"]')).toHaveAttribute('aria-selected', 'true');
      expect(await contrast(moveDialog.locator('[data-testid="files-move-option"][data-to="Invoices"]'))).toBeGreaterThanOrEqual(4.5);
      await untilStill(page);
      await page.screenshot({ path: shot(`APP-BASE-8-BASE-G85-move-${width}`) });
      await moveDialog.locator('[data-testid="files-move-dialog-submit"]').click();
      await expect(toastSaying(page, 'Moved to “Invoices”.')).toBeVisible();
      await expect(item(page, 'april.txt')).toHaveCount(0);

      // A folder, with what it holds, into another: the open folder follows it.
      await page.goto(`${A}/files?folder=Invoices`);
      await expect(item(page, 'Invoices/april.txt')).toBeVisible();
      await testid(page, 'files-folder-actions').click();
      await page.locator('ion-popover [data-testid="files-action-move"]').click();
      await moveDialog.locator('[data-testid="files-move-option"][data-to="Contracts"]').click();
      // Never inside itself: the folder is no destination of its own.
      await expect(moveDialog.locator('[data-testid="files-move-option"][data-to="Invoices"]')).toHaveCount(0);
      await moveDialog.locator('[data-testid="files-move-dialog-submit"]').click();
      await expect(toastSaying(page, 'Moved to “Contracts”.')).toBeVisible();
      await expect(page).toHaveURL(`${A}/files?folder=Contracts/Invoices`);
      await expect(item(page, 'Contracts/Invoices/april.txt')).toBeVisible();
      await snap(page, 'BASE-G85', width);

      // Deleting a file, after asking.
      await act(page, 'Contracts/Invoices/april.txt', 'delete');
      const ask = page.locator('.ep-confirm-dialog').last();
      await expect(ask).toContainText('You are about to delete “april.txt”. This cannot be undone.');
      await expect(ask.getByRole('button', { name: 'Delete' })).toBeInViewport({ ratio: 1 });
      await untilStill(page);
      await page.screenshot({ path: shot(`APP-BASE-8-BASE-G86-${width}`) });
      await ask.getByRole('button', { name: 'Delete' }).click();
      await expect(toastSaying(page, 'File deleted.')).toBeVisible();
      await expect(testid(page, 'files-empty')).toBeVisible();

      // Deleting a folder and everything in it; the screen goes back to where it was.
      await testid(page, 'files-folder-actions').click();
      await page.locator('ion-popover [data-testid="files-action-delete"]').click();
      await expect(ask).toContainText('You are about to delete “Invoices” and everything in it. This cannot be undone.');
      await ask.getByRole('button', { name: 'Delete' }).click();
      await expect(toastSaying(page, 'Folder deleted.')).toBeVisible();
      await expect(page).toHaveURL(`${A}/files?folder=Contracts`);
      await expect(testid(page, 'files-empty')).toBeVisible();
      await snap(page, 'BASE-G86-done', width);
    } finally {
      await wipe(context, A).catch(() => undefined);
      await context.close();
    }
  });

  test(`the plan's space at ${width}`, async ({ browser }) => {
    // The photo of hub `a` with a plan of 1 MB of space, as erplora.com sends it (`plan.max_storage_bytes`).
    const before = psql("select state::text from base_hub where slug = 'a'");
    psql(`update base_hub set state = state || '{\\"plan\\": {\\"max_storage_bytes\\": ${1024 * 1024}}}' where slug = 'a'`);
    const { context, page } = await hostPage(browser, A, { viewport, next: '/files' });
    try {
      await wipe(context, A);
      // What `a`'s apps keep counts too (an earlier spec's website images): the first file tops it up to 600 KB.
      const kept = await usedBytes(context, A);
      expect(kept, 'what the apps of `a` keep leaves room for the test').toBeLessThan(600 * 1024);
      await page.reload();
      const meter = testid(page, 'files-space');
      await expect(meter.locator('.usage-meter__label')).toHaveText(`Space: ${formatSize(kept, 'en')} of 1 MB`);
      const scan = Buffer.alloc(600 * 1024 - kept, 7);
      await upload(page, [{ name: 'scan.dat', mimeType: 'application/octet-stream', buffer: scan }]);
      await expect(item(page, 'scan.dat')).toBeVisible();
      await expect(meter.locator('.usage-meter__label')).toHaveText('Space: 600 KB of 1 MB');
      // The bar at the exact share, never figures rounded to GB.
      await expect(meter.locator('[role="progressbar"]')).toHaveAttribute('aria-valuenow', '59');
      await expect(meter).not.toContainText('GB');
      await snap(page, 'BASE-G82-space', width);

      // Past the plan's space, refused with its sentence; nothing is kept.
      await upload(page, [{ name: 'second.dat', mimeType: 'application/octet-stream', buffer: Buffer.alloc(600 * 1024, 7) }]);
      await expect(
        toastSaying(page, 'Could not upload “second.dat”: There is no space left for that file: your plan includes 1 MB.'),
      ).toBeVisible();
      await expect(item(page, 'second.dat')).toHaveCount(0);
      await snap(page, 'BASE-G83-no-space', width);
    } finally {
      psql(`update base_hub set state = '${before.replaceAll('"', '\\"')}' where slug = 'a'`);
      await wipe(context, A).catch(() => undefined);
      await context.close();
    }
  });
}

test('the employee opens and downloads, and changes nothing', async ({ browser }) => {
  const owner = await hostPage(browser, A, { viewport: VIEWPORTS[834], next: '/files' });
  const employee = await hostPage(browser, A, { viewport: VIEWPORTS[834], next: '/', credentials: EMPLOYEE });
  try {
    await wipe(owner.context, A);
    // The owner's session for the fleet's visual sweep (`ui-clip-sweep.sh --storage-state`), when asked.
    if (process.env.E2E_SAVE_STORAGE_STATE) await owner.context.storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
    await upload(owner.page, [{ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from(NOTE) }]);
    await expect(item(owner.page, 'notes.txt')).toBeVisible();
    expect((await api(owner.context, A, 'POST', '/files/folder', { parent: '', name: 'Invoices' })).status).toBe(200);
    await expect(item(owner.page, 'Invoices').locator('[data-testid="files-item-actions"]')).toBeVisible();

    const page = employee.page;
    await page.goto(`${A}/files`);
    await expect(item(page, 'notes.txt')).toBeVisible();
    // Nothing to do with a folder but open it: no «⋮», which would open an empty menu.
    await expect(item(page, 'Invoices')).toBeVisible();
    await expect(item(page, 'Invoices').locator('[data-testid="files-item-actions"]')).toHaveCount(0);
    await expect(testid(page, 'files-upload')).toHaveCount(0);
    await expect(testid(page, 'files-new-folder')).toHaveCount(0);
    await item(page, 'notes.txt').locator('[data-testid="files-item-actions"]').click();
    await expect(page.locator('ion-popover [data-testid="files-action-download"]')).toBeVisible();
    await expect(page.locator('ion-popover [data-testid="files-action-rename"]')).toHaveCount(0);
    await expect(page.locator('ion-popover [data-testid="files-action-delete"]')).toHaveCount(0);
    await snap(page, 'BASE-G82-employee', 834);
    // Nor by the API: only who runs the business changes the files.
    const refused = await api<{ code?: string }>(employee.context, A, 'POST', '/files/delete', { path: 'notes.txt' });
    expect(refused.status).toBe(403);
    expect((await api<Listing>(owner.context, A, 'GET', '/files')).data.files.map((f) => f.name)).toEqual(['notes.txt']);
  } finally {
    await wipe(owner.context, A).catch(() => undefined);
    await owner.context.close();
    await employee.context.close();
  }
});

test('hub b never sees, reads, moves nor deletes a’s files', async ({ browser }) => {
  const a = await hostPage(browser, A, { viewport: VIEWPORTS[1440], next: '/files' });
  const b = await hostPage(browser, B, { viewport: VIEWPORTS[1440], next: '/files' });
  try {
    await wipe(a.context, A);
    await wipe(b.context, B);
    await upload(a.page, [{ name: 'secret.txt', mimeType: 'text/plain', buffer: Buffer.from('only a') }]);
    await expect(item(a.page, 'secret.txt')).toBeVisible();

    // From b's host, nothing of a's: not listed, not read, not renamed, moved nor deleted.
    await b.page.reload();
    await expect(testid(b.page, 'files-empty')).toBeVisible();
    expect((await api<Listing>(b.context, B, 'GET', '/files')).data.files).toEqual([]);
    expect((await b.context.request.get(`${B}/api/files/raw?path=secret.txt`)).status()).toBe(404);
    for (const [path, body] of [
      ['/files/rename', { path: 'secret.txt', name: 'mine.txt' }],
      ['/files/move', { path: 'secret.txt', to: '' }],
      ['/files/delete', { path: 'secret.txt' }],
    ] as const) {
      expect((await api(b.context, B, 'POST', path, body)).status, `${path} at b`).toBe(404);
    }
    // A path that climbs out of the business's files is refused, never followed.
    for (const path of ['../secret.txt', '/secret.txt', '..\\secret.txt']) {
      const climbed = await b.context.request.get(`${B}/api/files/raw?path=${encodeURIComponent(path)}`);
      expect([400, 404, 422], `${path} at b`).toContain(climbed.status());
    }
    // Still a's, whole.
    const kept = await a.context.request.get(`${A}/api/files/raw?path=secret.txt`);
    expect(await kept.text()).toBe('only a');
  } finally {
    await wipe(a.context, A).catch(() => undefined);
    await wipe(b.context, B).catch(() => undefined);
    await a.context.close();
    await b.context.close();
  }
});
