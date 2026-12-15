// flow: WEBSITE-F10 — a business named with one long word (a brand written together, a web address) never makes its
// page scroll sideways on a phone: the bar keeps whole every word that fits on its line, and only a word longer than
// the whole line breaks. In the four designs, on the draft's page (the render of the public page), at 320 and 375.
// Hub `a`'s draft is put back as found, also when the test fails.
import { expect, test } from '@playwright/test';

import { api } from './hub-api';
import { horizontalOverflow } from './page-on-view';
import { A } from './stack';
import { baseline, ownerOfTheSite, siteAsFound } from './website-helpers';

const NAME = 'RestauranteLaBodeguilladelPuerto';
const TEMPLATES = ['classic', 'modern', 'minimal', 'bold'] as const;
const PHONES = [
  { width: 320, height: 568 },
  { width: 375, height: 667 },
] as const;

test('WEBSITE-F10: a name of one long word never makes the page scroll sideways on a phone, in any design', async ({ browser }) => {
  const { owner, found } = await ownerOfTheSite(browser, PHONES[1]);
  const { context, page } = owner;
  try {
    for (const template of TEMPLATES) {
      const site = baseline(template) as { content: Record<string, Record<string, unknown>> };
      const content = { ...site.content, topbar: { ...site.content.topbar, name: NAME } };
      const saved = await api(context, A, 'POST', '/website/site', { ...site, content });
      expect(saved.status, JSON.stringify(saved.data)).toBe(200);
      for (const size of PHONES) {
        await page.setViewportSize(size);
        await page.goto(`${A}/api/website/site/preview`);
        await expect(page.locator(`body.ws-${template} header .navbar-brand`)).toHaveText(NAME);
        expect(await horizontalOverflow(page), `${template} at ${size.width}`).toBeLessThanOrEqual(0);
      }
    }
  } finally {
    await siteAsFound(context, found);
    await context.close();
  }
});
