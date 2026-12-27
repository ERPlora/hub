// flow: BASE-F74 — after a deploy the page still asks for the old reader of PDF, which the server no longer has: the
// viewer said a good PDF was damaged until the page was reloaded by hand. Here the server stops serving that reader once,
// as after a deploy, and the page must load again by itself and then show the PDF; with no answer from the server, the
// viewer says the file did not arrive, never that it is damaged.
import { type Browser, expect, type Page, test } from '@playwright/test';

import { item, upload } from './base-files-helpers';
import { capture } from './captures';
import { documentPdf } from './expense-helpers';
import { gone, markDocument, sameDocument } from './gone-files';
import { api } from './hub-api';
import { hostPage } from './login';
import { FLEET_SIZES } from './page-on-view';
import { A } from './stack';
import { settled } from './still';

/** The reader of PDF as Vite serves it (dev, `pdf.worker.mjs` or its prebundled `…pdf__worker__mjs.js`) or as the build
 *  names it (`pdf.worker-<hash>.js`). */
const PDF_READER = /pdf(\.|_+)worker[\w.-]*\.m?js(\?.*)?$/;

const preview = (page: Page) => page.locator('[data-testid="file-preview"]').last();

/** Runs `steps` on Files of `a` at `size`, with a PDF of its own uploaded and the document marked; the PDF goes after. */
async function withPdfInFiles(
  browser: Browser,
  size: { width: number; height: number },
  steps: (page: Page, name: string) => Promise<void>,
): Promise<void> {
  const name = `lost-reader-${size.width}-${Date.now()}.pdf`;
  const { context, page } = await hostPage(browser, A, { viewport: size, next: '/files' });
  try {
    await upload(page, [{ name, mimeType: 'application/pdf', buffer: await documentPdf(context, name) }]);
    await expect(item(page, name)).toBeVisible();
    await markDocument(page);
    await steps(page, name);
  } finally {
    await api(context, A, 'POST', '/files/delete', { path: name });
    await context.close();
  }
}

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;

  test(`BASE-F74: after a deploy, a PDF whose reader is gone loads the page again and shows it, never «damaged», at ${label}`, async ({
    browser,
  }) => {
    await withPdfInFiles(browser, size, async (page, name) => {
      const { refused } = await gone(page, PDF_READER);
      const reloaded = page.waitForEvent('load');
      await item(page, name).getByTestId('files-item-main').click();
      await reloaded;
      expect(await sameDocument(page), 'the page loads again by itself').toBe(false);
      expect(refused()).toBe(1);
      await expect(page).toHaveURL(new RegExp(`^${A}/files`));

      await item(page, name).getByTestId('files-item-main').click();
      await expect(preview(page).getByTestId('file-preview-pdf').locator('canvas').first()).toBeVisible();
      await expect(preview(page).getByTestId('file-preview-damaged')).toHaveCount(0);
      await settled(page);
      await capture(page, `base-files-preview-lost-reader-reloaded-${label}`);
    });
  });

  test(`BASE-F74: a PDF whose reader is gone and no answer from the server: «could not be opened», never «damaged», at ${label}`, async ({
    browser,
  }) => {
    await withPdfInFiles(browser, size, async (page, name) => {
      // The reader never arrives, and the server's answer for it, the check before a fresh document, is lost on the way.
      await page.route(PDF_READER, (route) =>
        route.request().method() === 'HEAD' ? route.abort('internetdisconnected') : route.fulfill({ status: 404, body: 'Not Found' }),
      );
      await item(page, name).getByTestId('files-item-main').click();
      const error = preview(page).getByTestId('file-preview-error');
      await expect(error).toContainText('The file could not be opened');
      await expect(error).toContainText('Check the connection');
      await expect(preview(page).getByTestId('file-preview-damaged')).toHaveCount(0);
      expect(await sameDocument(page)).toBe(true);
      await settled(page);
      await capture(page, `base-files-preview-lost-reader-no-answer-${label}`);
    });
  });
}
