// VeriFactu → Settings lists what keeps the business from going live with a bullet per reason. The theme's reset takes
// the bullet off every list, so without it the reasons read as loose lines with the same indent, and a reason that
// takes two lines cannot be told from the next one. The e2e server keeps going live closed, so «It cannot go live
// yet:» always lists at least that reason. Measured in each size and language: the marker style the browser paints,
// and every reason's text indented from the notice's intro by the room its bullet takes.
// flow: VERIFACTU-F08
import { type Browser, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { login, saveSessionForTheSweep, signedInSpanish } from './login';
import { expectApart } from './gaps';
import { shown, THREE_SIZES } from './page-on-view';
import { A } from './stack';

const SETTINGS = '/verifactu/settings';
/** The least room a bullet needs before the text of its item. */
const MARKER_ROOM = 16;
const INTRO = { en: 'It cannot go live yet:', es: 'Todavía no puede pasar a producción:' } as const;

async function openSettings(browser: Browser, size: (typeof THREE_SIZES)[number], lang: 'en' | 'es'): Promise<Page> {
  if (lang === 'es') return (await signedInSpanish(browser, size, SETTINGS)).page;
  const context = await browser.newContext({ baseURL: A, viewport: size, locale: 'en-US' });
  const page = await context.newPage();
  await login(page, A, SETTINGS);
  await saveSessionForTheSweep(context);
  return page;
}

for (const lang of ['en', 'es'] as const) {
  for (const size of THREE_SIZES) {
    test(`Settings bullets each reason that keeps it from going live, ${lang} at ${size.label}`, async ({ browser }) => {
      const page = await openSettings(browser, size, lang);
      try {
        const notice = shown(page).locator('[data-testid=verifactu-settings-live-blockers]');
        await expect(notice).toContainText(INTRO[lang]);
        await expect(notice.locator('ul > li').first()).toBeVisible();

        const list = await notice.locator('ul').evaluate((ul) => {
          const intro = ul.parentElement!.getBoundingClientRect();
          const items = [...ul.querySelectorAll(':scope > li')].map((li) => li.getBoundingClientRect());
          return {
            marker: getComputedStyle(ul).listStyleType,
            indents: items.map((item) => Math.round(item.left - intro.left)),
            rightEdge: Math.max(...items.map((item) => item.right)),
          };
        });
        expect(list.marker, 'each reason has its bullet').toBe('disc');
        for (const indent of list.indents) expect(indent, 'a reason leaves room for its bullet').toBeGreaterThanOrEqual(MARKER_ROOM);
        expect(list.rightEdge).toBeLessThanOrEqual(size.width);
        // «Sending»: neither notice touches the other nor the button; «Live test»: nor its buttons the text over them.
        const settings = shown(page);
        const certificate = settings.locator('[data-testid=verifactu-settings-certificate-required]');
        if (await certificate.count()) await expectApart(certificate, `the certificate's notice, ${lang} at ${size.label}`);
        await expectApart(notice, `the reasons, ${lang} at ${size.label}`);
        await expectApart(settings.locator('[data-testid=verifactu-settings-test]').locator('..'), `the live test's buttons, ${lang} at ${size.label}`);
        await capture(page, `verifactu-settings-reasons-${lang}-${size.label}`, { fullPage: true });
      } finally {
        await page.context().close();
      }
    });
  }
}
