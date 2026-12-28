// flow: BASE-F64, BASE-F92 — what opens over the page stays inside the screen at every interface size of «My profile».
// The size is a zoom on <html>, and a viewport unit does not take it off: at 120 % a box of `100vw` is a fifth wider than
// the screen. On a phone the assistant's panel left the start of every line and the paperclip out by the left, and the
// calendar of a date field ran a few pixels past the right edge; what the bell says under the mouse lost its start, also
// with the assistant open beside the page. Measured against the screen, never against what holds them, which runs out
// with them.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { actionBell } from './action-center';
import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { uniqueName } from './business';
import { capture } from './captures';
import { cutInPicker, openPicker } from './date-time-fields';
import { signedIn } from './flow-helpers';
import { api } from './hub-api';
import { shown } from './page-on-view';
import { LARGEST_INTERFACE, rememberInterfaceSize } from './screen';
import { A } from './stack';
import { settled } from './still';
import { openAssistant } from './topbar';

const PHONES = [
  { width: 375, height: 667 },
  { width: 390, height: 844 },
] as const;
const TABLET = { width: 820, height: 1180 } as const;
const SCALES = [100, 110, LARGEST_INTERFACE] as const;

/** How far `box` runs past each side of the screen, in screen px. */
function pastTheScreen(box: Locator): Promise<{ left: number; right: number }> {
  return box.evaluate((el) => {
    const { left, right } = el.getBoundingClientRect();
    return { left: Math.max(0, Math.round(-left)), right: Math.max(0, Math.round(right - window.innerWidth)) };
  });
}

/** The page at `path` as the device paints it from its first load at `scale` %. */
async function openedAt(page: Page, path: string, scale: number): Promise<void> {
  await rememberInterfaceSize(page, scale);
  await page.goto(`${A}${path}`);
}

test('BASE-F92: on a phone, the assistant’s panel takes exactly the screen’s width at 100 %, 110 % and 120 %', async ({ browser }) => {
  const { context, page } = await signedIn(browser, '/', PHONES[0]);
  try {
    for (const scale of SCALES) {
      await openedAt(page, '/', scale);
      const panel = await openAssistant(page);
      for (const phone of PHONES) {
        await page.setViewportSize(phone);
        await settled(page);
        const where = `${scale} % at ${phone.width} px`;
        expect.soft(await pastTheScreen(panel), `the panel, ${where}`).toEqual({ left: 0, right: 0 });
        expect.soft(await pastTheScreen(panel.getByTestId('assistant-attach')), `the paperclip, ${where}`).toEqual({ left: 0, right: 0 });
        expect.soft(Math.round((await panel.boundingBox())!.width), `the panel's width, ${where}`).toBe(phone.width);
        if (scale === LARGEST_INTERFACE) await capture(page, `BASE-F92-panel-${scale}-${phone.width}`);
      }
    }
  } finally {
    await context.close();
  }
});

test('BASE-F64: on a phone, the calendar of a date field shows whole at 100 %, 110 % and 120 %', async ({ browser }) => {
  const { context, page } = await signedIn(browser, '/', PHONES[0]);
  const turnedOn: string[] = [];
  try {
    await turnOnMissing(context, A, ['staff'], turnedOn);
    for (const scale of SCALES) {
      for (const phone of PHONES) {
        const where = `${scale} % at ${phone.width} px`;
        await page.setViewportSize(phone);
        await openedAt(page, '/staff/commissions?period=custom&date_from=2026-12-01&date_to=2026-12-28', scale);
        const picker = await openPicker(page, shown(page).getByTestId('staff-commissions-from'), 'date');
        await settled(page);
        const calendar = page.locator('ion-popover.ep-picker-field__popover--date:not(.overlay-hidden) .popover-content');
        expect.soft(await pastTheScreen(calendar), `the calendar, ${where}`).toEqual({ left: 0, right: 0 });
        expect.soft(await cutInPicker(picker), `days and buttons cut, ${where}`).toEqual([]);
        if (scale === LARGEST_INTERFACE) await capture(page, `BASE-F64-calendar-${scale}-${phone.width}`);
      }
    }
  } finally {
    await turnOffTurnedOn(context, A, turnedOn);
    await context.close();
  }
});

/** A title no bar has room for: longer than the widest the bell shows. */
const LONG_TITLE = 'A notice of the business with a title that takes more than one line of a phone to read whole';

test('BASE-F64: what the bell says under the mouse stays on the screen at 100 %, 110 % and 120 %', async ({ browser }) => {
  const { context, page } = await signedIn(browser, '/', PHONES[0]);
  const turnedOn: string[] = [];
  try {
    await turnOnMissing(context, A, ['demo'], turnedOn);
    const item = await api(context, A, 'POST', '/demo/items', { name: uniqueName('Bell under the mouse') });
    expect(item.status, 'a notice for the bell').toBe(201);
    for (const beside of [false, true]) {
      for (const scale of SCALES) {
        await page.setViewportSize(beside ? TABLET : PHONES[0]);
        await openedAt(page, '/', scale);
        if (beside) await openAssistant(page);
        await settled(page);
        const said = page.locator('.action-bell__hover');
        await expect(said).toBeAttached();
        await said.locator('> span').evaluate((title, text) => (title.textContent = text), LONG_TITLE);
        await actionBell(page).hover();
        await expect(said).toBeVisible();
        const where = `${scale} %${beside ? ', the assistant beside' : ''}`;
        expect.soft(await pastTheScreen(said), `what the bell says, ${where}`).toEqual({ left: 0, right: 0 });
        if (scale === LARGEST_INTERFACE) await capture(page, `BASE-F64-bell-${scale}-${beside ? TABLET.width : PHONES[0].width}`);
      }
    }
  } finally {
    await turnOffTurnedOn(context, A, turnedOn);
    await context.close();
  }
});
