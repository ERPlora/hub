// flow: FLOW-F11, FLOW-F13
// The buttons that add a step and the steps of «Try it» paint the theme's card surface and their words read on it, in
// the light theme and in the dark one: they asked for a colour the theme never declared and came out white, with light
// text, in the dark theme (hub#3433). At the three sizes. Nothing is saved.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { contrast } from './base-files-helpers';
import { capture } from './captures';
import { newAutomationIn, option, withAppsOn } from './flow-helpers';
import { saveSessionForTheSweep } from './login';
import { horizontalOverflow, THREE_SIZES } from './page-on-view';

const SCHEMES = ['light', 'dark'] as const;
const LOOK_UP = 'customer.customer.list';

/** The page in `scheme`, the shell painting it (the person's mode follows the system's). */
async function inScheme(page: Page, scheme: (typeof SCHEMES)[number]): Promise<void> {
  await page.emulateMedia({ colorScheme: scheme });
  const html = expect(page.locator('html'));
  await (scheme === 'dark' ? html.toHaveClass(/\bion-palette-dark\b/) : html.not.toHaveClass(/\bion-palette-dark\b/));
}

/** `box` paints the theme's card surface, as the browser resolves it beside it, and its words read on it (WCAG AA). */
async function expectOnTheCard(box: Locator, where: string): Promise<void> {
  const { painted, card } = await box.evaluate((element) => {
    const probe = document.createElement('div');
    probe.style.backgroundColor = 'var(--ion-card-background)';
    (element.parentElement ?? document.body).append(probe);
    const surface = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return { painted: getComputedStyle(element).backgroundColor, card: surface };
  });
  expect(painted, `${where}: the card surface`).toBe(card);
  expect(await contrast(box), `${where}: its words on it`).toBeGreaterThanOrEqual(4.5);
}

for (const size of THREE_SIZES) {
  test(`FLOW-F11/F13: the buttons that add a step and the steps of «Try it» follow the theme, at ${size.label}`, async ({ browser }) => {
    await withAppsOn({ browser, viewport: size, apps: ['customer'] }, async (page, context) => {
      const editor = await newAutomationIn(page, 'es');
      await editor.locator('[data-testid=flow-editor-add-query]').click();
      await editor.locator('[data-testid=flow-step-action-s1] input').click();
      await option(page, 'flow-step-action-s1', LOOK_UP).click();
      const adders = await editor.locator('[data-testid^=flow-editor-add-]').all();
      expect(adders.length).toBeGreaterThan(1);
      for (const scheme of SCHEMES) {
        await inScheme(page, scheme);
        for (const [index, adder] of adders.entries()) await expectOnTheCard(adder, `${scheme}: add button ${index + 1}`);
        await capture(page, `FLOW-F11-add-buttons-${scheme}-${size.label}`);
      }

      await editor.locator('[data-testid=flow-editor-test]').click();
      const step = editor.locator('[data-testid=flow-test-step-s1]');
      await expect(step).toBeVisible();
      for (const scheme of SCHEMES) {
        await inScheme(page, scheme);
        await expectOnTheCard(step, `${scheme}: a step of «Try it»`);
        await capture(page, `FLOW-F13-try-it-steps-${scheme}-${size.label}`);
      }
      expect(await horizontalOverflow(page), `no sideways scroll at ${size.label}`).toBeLessThanOrEqual(0);
      await saveSessionForTheSweep(context);
    });
  });
}
