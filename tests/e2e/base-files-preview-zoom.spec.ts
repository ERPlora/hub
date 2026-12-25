// flow: BASE-F74 — a photo zoomed in in the viewer of Files can be scrolled to its left edge. The viewer centred what
// it shows, and a photo zoomed past its width ran off on the left too, where no scroll reaches.
import { expect, type Locator, test } from '@playwright/test';

import { api } from './hub-api';
import { capture } from './captures';
import { item, png, upload } from './base-files-helpers';
import { hostPage } from './login';
import { A } from './stack';
import { settled } from './still';

const NAME = `wide-photo-${Date.now()}.png`;
/** A tablet held upright and a low phone. */
const SIZES = [{ width: 820, height: 1180 }, { width: 375, height: 667 }] as const;

/** How much of the photo lies past the left edge of the viewer's body with the body scrolled all the way left: what
 *  no one can scroll to. */
async function cutOnTheLeft(body: Locator, image: Locator): Promise<number> {
  await body.evaluate((element) => {
    element.scrollLeft = 0;
  });
  const [box, photo] = await Promise.all([body.boundingBox(), image.boundingBox()]);
  if (!box || !photo) throw new Error('the viewer shows no photo');
  return box.x - photo.x;
}

test('BASE-F74: a photo zoomed in past the viewer scrolls to its left edge', async ({ browser }) => {
  const { context, page } = await hostPage(browser, A, { viewport: SIZES[0], next: '/files' });
  try {
    await upload(page, [{ name: NAME, mimeType: 'image/png', buffer: png(1600, 400) }]);
    const preview = page.locator('[data-testid="file-preview"]').last();
    const body = preview.locator('.file-preview-body');
    const image = preview.getByTestId('file-preview-image');
    for (const size of SIZES) {
      const label = `${size.width}x${size.height}`;
      await page.setViewportSize(size);
      await item(page, NAME).getByTestId('files-item-main').click();
      await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(1600);
      await settled(page);
      const fitted = (await image.boundingBox())?.width ?? 0;
      await preview.getByTestId('file-preview-zoom-in').click();
      await expect.poll(async () => (await image.boundingBox())?.width ?? 0).toBeGreaterThan(fitted);
      await settled(page);
      expect(await cutOnTheLeft(body, image), `${label}: zoomed in, the photo scrolls to its left edge`).toBeLessThanOrEqual(0);
      await capture(page, `base-files-preview-zoomed-${label}`);
      await preview.getByTestId('file-preview-close').click();
      await expect(preview).toBeHidden();
    }
  } finally {
    await api(context, A, 'POST', '/files/delete', { path: NAME });
    await context.close();
  }
});
