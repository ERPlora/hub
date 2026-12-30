// flow: BASE-F92 BASE-F144
// The assistant's panel beside a window of the page. With the panel open, «New reservation» is opened and filled by the
// tools of the screen, called from the page with no model: no field of the form takes the cursor, which on a tablet
// opens the keyboard over the form. Then the person writes in the panel's box and the words reach it, «Stop» stops the
// answer that comes, the box takes more words, and the form is still open with its values. At a tablet's size and at a
// computer's.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { box, lastAnswer, panel, send } from './assistant-panel';
import { capture } from './captures';
import { panelSpec } from './provider-helpers';
import { openTheBookAroundTheFile, SOON, TAG } from './reservation-book-helpers';
import { everyButton, everyField, type Filled, named, use, withScreenTools } from './screen-tools-page';
import { ownerPage } from './service-helpers';
import { untilStill } from './still';
import { openAssistant } from './topbar';

test.describe.configure({ mode: 'serial' });

openTheBookAroundTheFile();
panelSpec();

const SIZES = [
  { name: 'tablet', width: 1280, height: 800 },
  { name: 'desk', width: 1440, height: 900 },
];
const FORM = 'ion-modal[data-testid="reservation-form"]';
const TYPING = 'ion-input input, ion-textarea textarea, ion-searchbar input';

const form = (page: Page): Locator => page.locator(FORM);
const nameField = (page: Page): Locator => form(page).locator('[data-testid="reservation-form-guest_name"] input');

/** From now on, each field of the form that takes the cursor: its test id and whether one types in it (a read-only field,
 *  as a date field that opens its calendar, opens no keyboard). */
async function watchTheFieldsFocused(page: Page): Promise<() => Promise<{ field: string; types: boolean }[]>> {
  await page.evaluate(
    ([inForm, typing]) => {
      const seen = window as unknown as { e2eFieldsFocused: { field: string; types: boolean }[] };
      seen.e2eFieldsFocused = [];
      document.addEventListener('focusin', (event) => {
        const target = event.target as HTMLInputElement;
        if (!target.matches(typing) || !target.closest(inForm)) return;
        const field = target.closest('[data-testid]')?.getAttribute('data-testid') ?? target.tagName;
        seen.e2eFieldsFocused.push({ field, types: !target.readOnly });
      });
    },
    [FORM, TYPING],
  );
  return () => page.evaluate(() => (window as unknown as { e2eFieldsFocused: { field: string; types: boolean }[] }).e2eFieldsFocused);
}

const focusIn = (page: Page, where: string): Promise<boolean> => page.evaluate((selector) => !!document.activeElement?.closest(selector), where);

/** Whether what a tap at the middle of the panel's box lands on is the panel, and not a window over it. */
const panelOnTop = (page: Page): Promise<boolean> =>
  box(page).evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return !!document.elementFromPoint(x + width / 2, y + height / 2)?.closest('[data-testid="assistant-panel"]');
  });

for (const size of SIZES) {
  test(`at ${size.width}x${size.height}, the panel is used with «New reservation» filled beside it`, async ({ browser }) => {
    test.setTimeout(180_000);
    const guest = `${TAG} Beside ${size.name}`;
    const { context, page } = await ownerPage(browser, '/', size);
    try {
      await openAssistant(page);
      await expect(box(page)).toBeVisible();
      await withScreenTools(page);
      const list = await use(page, 'screen_read', { route: '/reservation/reservations' });
      const opened = await use(page, 'screen_read', { press: named(everyButton(list), /^new reservation$/i).n });
      expect([opened.window, opened.title]).toEqual([true, 'New reservation']);
      const fields = everyField(opened);
      // The window has opened and put the cursor in its first field, as the tablet showed, before the assistant fills it.
      await untilStill(page, 'the window was still opening');
      await expect.poll(() => focusIn(page, '[data-testid="reservation-form-guest_name"]'), { message: 'the form put the cursor in «Name»' }).toBe(true);
      const fieldsFocused = await watchTheFieldsFocused(page);
      const filled = await use<Filled>(page, 'screen_fill', {
        fields: [
          { field: named(fields, /^name$/i).n, value: guest },
          { field: named(fields, /^phone$/i).n, value: '600111222' },
          { field: named(fields, /^date$/i).n, value: SOON.date },
          { field: named(fields, /^time$/i).n, value: SOON.time },
          { field: named(fields, /^party$/i).n, value: 4 },
        ],
      });
      expect(filled.fields.map(({ status }) => status)).toEqual(['set', 'set', 'set', 'set', 'set']);
      const focused = await fieldsFocused();
      console.log(`fields of the form that took the cursor while it was filled: ${JSON.stringify(focused)}`);
      expect(focused.filter(({ types }) => types), 'a field of the form one types in took the cursor while it was filled').toEqual([]);
      expect(await focusIn(page, FORM), 'the cursor was left in the form').toBe(false);

      expect(await panelOnTop(page), 'a tap on the panel’s box lands on the panel').toBe(true);
      await box(page).click();
      await box(page).pressSequentially('E2E-SLOW');
      await expect(box(page)).toHaveValue('E2E-SLOW');
      expect(await focusIn(page, '[data-testid="assistant-panel"]'), 'the cursor is in the panel').toBe(true);
      await box(page).press('Enter');
      await expect(lastAnswer(page)).toContainText('This answer is long');
      await panel(page).locator('[data-testid="assistant-stop"]').click();
      await expect(lastAnswer(page)).toContainText('Stopped.');
      await expect(send(page)).toBeVisible();

      await box(page).pressSequentially('Put it at three');
      await expect(box(page)).toHaveValue('Put it at three');

      await expect(form(page)).toBeVisible();
      await expect(nameField(page)).toHaveValue(guest);
      await expect(form(page).locator('[data-testid="reservation-form-guest_phone"] input')).toHaveValue('600111222');
      const name = `assistant-panel-beside-form-${size.width}x${size.height}`;
      await test.info().attach(name, { body: await capture(page, name), contentType: 'image/png' });
    } finally {
      await context.close();
    }
  });
}
