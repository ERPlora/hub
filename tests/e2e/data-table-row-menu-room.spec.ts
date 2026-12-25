// flow: APPOINTMENT-F07
// The «⋮» of a list row on a short phone (375 × 610, the room Chrome leaves on a phone): an appointment's menu has eight
// actions, more than fit over or under a row low on the screen. Ionic squeezed it into the room under the row, one line
// tall with «Edit» alone in sight; it opens on the side with more room, as tall as that room, scrolling inside for what
// does not fit, as the list of a dropdown does. The same on a laptop's window without a touch screen, where Ionic draws
// a line around the menu: a menu as tall as the room over its row no longer fitted there by that line and went back to
// a strip under the row. Booked through the apps' own API on a Monday ahead.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { aMonday, bookACut, cleanSalonAndCards, openForACut } from './appointment-helpers';
import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { localOwner } from './reports-local-auth';
import { stamp } from './sale-helpers';
import { settled } from './still';
import { A } from './stack';

const RUN = stamp();
const SALON = `E2E RMR ${RUN}`;
const PHONE = { width: 375, height: 610 };
/** A laptop's window under the browser's own bar, without a touch screen: Ionic draws its menus as on a desktop. */
const LAPTOP = { width: 1366, height: 650 };
const NEEDED = ['customer', 'service', 'schedule', 'staff', 'appointment'];
const DAY = aMonday(3);
const TIMES = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30'];
/** What Ionic keeps between a menu and the screen's edge: over its button, 25 px of safe area, 5 of padding and the
 *  10 px of its arrow; under it, the arrow and the padding. */
const EDGE = { above: 40, below: 15 };
const turnedOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  const { context } = await localOwner(browser, PHONE);
  await turnOnMissing(context, A, NEEDED, turnedOn);
  const salon = await openForACut(context, SALON, DAY);
  for (const [i, time] of TIMES.entries()) await bookACut(context, { tag: SALON, day: DAY, ...salon, customer: `Clienta ${i}`, time });
  await context.close();
});

test.afterAll(async ({ browser }) => {
  cleanSalonAndCards(SALON);
  const { context } = await localOwner(browser, PHONE);
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

interface Box {
  top: number;
  bottom: number;
}

const menuButtons = (page: Page) => page.locator('[data-testid^="appointment-list-row-"][data-testid$="-menu"]:visible');

/** The «⋮» of the lowest row whose button is whole on a screen `height` tall and has more room over it than under it;
 *  given the height a whole menu asks for (`wanted`), the lowest such row where that menu fits on neither side. */
async function lowMenuButton(page: Page, height: number, wanted = Number.MAX_SAFE_INTEGER): Promise<{ id: string; box: Box }> {
  const buttons = menuButtons(page);
  await expect(buttons.first()).toBeVisible();
  const found = await buttons.evaluateAll(
    (els, { height, wanted, edge }) => {
      const boxes = els.map((el) => ({ id: el.getAttribute('data-testid') ?? '', box: el.getBoundingClientRect() }));
      const whole = boxes.filter(
        ({ box }) =>
          box.top >= 0 &&
          box.bottom <= height &&
          box.top > height - box.bottom &&
          Math.max(box.top - edge.above, height - box.bottom - edge.below) < wanted,
      );
      const lowest = whole.sort((a, b) => b.box.top - a.box.top)[0];
      return lowest ? { id: lowest.id, box: { top: lowest.box.top, bottom: lowest.box.bottom } } : null;
    },
    { height, wanted, edge: EDGE },
  );
  expect(found, 'a row low on the screen, with more room over its «⋮» than under it').not.toBeNull();
  return found as { id: string; box: Box };
}

/** The open row menu: its box on the screen and the height its whole list asks for. */
async function openMenu(page: Page): Promise<{ box: Box; wanted: number; items: number }> {
  const menu = page.locator('ion-popover.data-table__row-menu').last();
  await expect(menu.locator('ion-item').first()).toBeVisible();
  await settled(page);
  return menu.evaluate((popover) => {
    const content = popover.shadowRoot?.querySelector('.popover-content')?.getBoundingClientRect();
    const list = popover.querySelector('ion-list') as HTMLElement;
    return {
      box: { top: content?.top ?? 0, bottom: content?.bottom ?? 0 },
      wanted: list.scrollHeight,
      items: popover.querySelectorAll('ion-item').length,
    };
  });
}

async function agendaList(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  await page.goto(`${A}/appointment/agenda?view=list&date=${DAY}`);
  await expect(page.locator('[data-testid^="appointment-list-row-"]').first()).toBeVisible();
  await settled(page);
  return page;
}

/** The menu open on `button` opens over its row, inside a screen `height` tall, and as tall as the room there: the whole
 *  of it fits on neither side. Measured with the menu open: the row stays where it was tapped while its menu is on the
 *  screen. Returns how many actions it holds. */
async function opensOverTheRow(page: Page, button: string, height: number): Promise<number> {
  const menu = await openMenu(page);
  const anchor = await page.getByTestId(button).evaluate((el) => el.getBoundingClientRect().toJSON() as Box);
  const above = anchor.top - EDGE.above;
  const below = height - anchor.bottom - EDGE.below;
  expect(menu.wanted, 'the whole menu fits neither over the row nor under it').toBeGreaterThan(Math.max(above, below));
  expect(menu.box.bottom, 'the menu opens over the row').toBeLessThanOrEqual(anchor.top);
  expect(menu.box.top, 'its top stays on the screen').toBeGreaterThanOrEqual(0);
  expect(menu.box.bottom - menu.box.top, 'as tall as the room over the row').toBeGreaterThanOrEqual(above - 2);
  return menu.items;
}

test('a long row menu low on a short phone opens over the row, as tall as the room there, never as a one-line strip', async ({ browser }) => {
  const { context } = await localOwner(browser, PHONE, { hasTouch: true, language: 'es' });
  const page = await agendaList(context);
  const button = await lowMenuButton(page, PHONE.height);

  await page.getByTestId(button.id).tap();
  expect(await opensOverTheRow(page, button.id, PHONE.height), 'every action of the appointment is in the menu').toBe(8);
  await context.close();
});

test('on a laptop without a touch screen, a long row menu that fits on neither side opens over the row, as tall as the room there', async ({
  browser,
}) => {
  const { context } = await localOwner(browser, LAPTOP, { language: 'es' });
  const page = await agendaList(context);
  // The height a whole menu asks for, read on the first row: every appointment of the day is booked alike.
  await menuButtons(page).first().click();
  const { wanted } = await openMenu(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('ion-popover.data-table__row-menu ion-item').first()).toBeHidden();
  const button = await lowMenuButton(page, LAPTOP.height, wanted);

  await page.getByTestId(button.id).click();
  await opensOverTheRow(page, button.id, LAPTOP.height);
  await context.close();
});
