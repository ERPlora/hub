// BASE-F73 by dragging, on a slow connection: a file dropped on Files while another is still going up waits behind
// it instead of being lost, the count grows, and the run ends with one notice and both files in the folder. Only on
// a desktop: phones and tablets have no drag from the computer.
import { expect, test } from '@playwright/test';

import { item, VIEWPORTS, wipe } from './base-files-helpers';
import { dragFiles, middleOf } from './file-drop';
import { hostPage } from './login';
import { shown, testid } from './page-on-view';
import { A } from './stack';
import { readableToasts } from './toast-helpers';

test('a file dropped while another goes up is uploaded behind it', async ({ browser }) => {
  const { context, page } = await hostPage(browser, A, { viewport: VIEWPORTS[1440], next: '/files' });
  try {
    await wipe(context, A);
    await page.reload();
    await expect(testid(page, 'files-empty')).toBeVisible();
    await page.route('**/api/files/upload', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });
    const manager = shown(page).getByTestId('files-manager');

    await (await dragFiles(page, [{ name: 'first.txt', buffer: Buffer.from('first') }], await middleOf(manager))).drop();
    await expect(testid(page, 'files-progress')).toHaveText('Uploading 1 of 1…');

    const second = await dragFiles(page, [{ name: 'second.txt', buffer: Buffer.from('second') }], await middleOf(manager));
    await expect(page.getByTestId('files-drop')).toContainText('Drop the files to upload them here');
    await second.drop();
    await expect(testid(page, 'files-progress')).toHaveText('Uploading 1 of 2…');

    await expect(testid(page, 'files-progress')).toBeHidden({ timeout: 10_000 });
    await expect(item(page, 'first.txt')).toBeVisible();
    await expect(item(page, 'second.txt')).toBeVisible();
    await expect.poll(() => readableToasts(page)).toEqual(['Files uploaded.']);
  } finally {
    await wipe(context, A).catch(() => undefined);
    await context.close();
  }
});
