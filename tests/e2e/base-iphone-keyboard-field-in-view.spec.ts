// flow: BASE-F132, CUSTOMER-F01, TASK-F01, BASE-F64 — the Hub on an iPhone, in Safari or installed on its home screen:
// the on-screen keyboard covers the bottom of the screen instead of shrinking the page. Every box of a form, in a
// window (a new customer, with «Más datos» open, a new task) and in a page (My profile), stays in view over the
// keyboard while the person types in it, the last ones too, and what is typed reaches it. The list a search box opens is
// beside it, in view, and its options can be chosen, at every interface size. The keyboard is the stand-in
// of ios-keyboard.ts, 385 px tall over a 375x762 screen, as measured on an iPhone 13 mini.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { afterADoubleTap } from './click-landing';
import { IPHONE, keyboardDown, keyboardUp, placeOf, placeOfList, withIphoneKeyboard } from './ios-keyboard';
import { appsOnForTheFile } from './local-owner-apps';
import { shown } from './page-on-view';
import { signInOwner } from './reports-local-auth';
import { INTERFACE_SIZE_KEY } from './screen';
import { A } from './stack';
import { settled } from './still';

const KEY = 'BASE-IPHONE-KEYBOARD-FIELD-IN-VIEW';
const SCREEN = { width: 375, height: 762 };
const KEYBOARD = 385;
const BOXES =
  'input:not(.cloned-input):not([readonly]):not([disabled]):not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), textarea:not([readonly])';

// Safari's user agent and a finger: Ionic tells an iPhone by them, and the keyboard is ios-keyboard.ts's stand-in. The
// spec runs in the stack's browser, like every other (it was also run in Playwright's WebKit).
test.use({ viewport: SCREEN, hasTouch: true, isMobile: true, userAgent: IPHONE, locale: 'es-ES' });
test.describe.configure({ timeout: 180_000 });
appsOnForTheFile(['customer', 'task', 'tax', 'staff', 'service']);

interface Form {
  name: string;
  path: string;
  open: (page: Page) => Promise<Locator>;
}

const FORMS: Form[] = [
  {
    name: 'Customers › New customer, with «Más datos» open',
    path: '/customer/customers',
    open: async (page) => {
      await shown(page).getByTestId('customer-list-add').tap();
      const form = page.getByTestId('customer-create');
      await form.getByTestId('customer-form-more').locator('summary').tap();
      return form;
    },
  },
  {
    name: 'Tasks › New task',
    path: '/task/tasks',
    open: async (page) => {
      await shown(page).getByTestId('task-tasks-add').tap();
      return page.getByTestId('task-form');
    },
  },
  {
    name: 'My profile',
    path: '/profile',
    open: async (page) => {
      await expect(shown(page).getByTestId('profile-photo')).toBeVisible();
      return shown(page);
    },
  },
];

/** The list a finger on `box` opens, once Ionic has put it in its place; nothing to wait for in a box without one. Before
 *  that, for a frame, the list lies where Ionic first draws it, unseen, and nothing on the page moves yet. */
async function listOpenedBy(page: Page, box: Locator): Promise<{ presented: Promise<void> }> {
  if ((await box.getAttribute('role')) !== 'combobox') return { presented: Promise.resolve() };
  return { presented: page.evaluate(() => new Promise<void>((done) => document.addEventListener('ionPopoverDidPresent', () => done(), { once: true }))) };
}

/** The list `box` has opened is beside it, clear of it, and whole over the keyboard. */
async function expectListInView(box: Locator, name: string): Promise<void> {
  const list = await placeOfList(box);
  expect(list.top, `the list of ${name} is not above what is in view`).toBeGreaterThanOrEqual(list.inViewFrom);
  expect(list.bottom, `the list of ${name} ends over the keyboard`).toBeLessThanOrEqual(list.inViewTo);
  expect(list.gap, `the list of ${name} does not cover its field`).toBeGreaterThanOrEqual(0);
  expect(list.gap, `the list of ${name} is beside its field`).toBeLessThanOrEqual(12);
}

/** A search box leaves its list open when the cursor goes: a tap anywhere else closes it, as the person does before
 *  the next box. */
async function closeOpenList(page: Page): Promise<void> {
  const lists = page.locator('ion-popover:not(.overlay-hidden)');
  if ((await lists.count()) === 0) return;
  await page.touchscreen.tap(SCREEN.width / 2, 10);
  await expect(lists).toHaveCount(0);
  await settled(page);
}

/** A box that takes a short word whole (not a day of two figures). */
const takesWords = (el: HTMLElement): boolean =>
  el instanceof HTMLTextAreaElement ||
  (el instanceof HTMLInputElement && ['text', 'email', 'search'].includes(el.type) && !(el.maxLength > 0 && el.maxLength < 3));

/** The boxes a finger can type in, in the order the person meets them. */
async function boxesOf(where: Locator): Promise<Locator[]> {
  const all = where.locator(BOXES);
  const boxes: Locator[] = [];
  for (let n = 0; n < (await all.count()); n++) if (await all.nth(n).isVisible()) boxes.push(all.nth(n));
  return boxes;
}

for (const form of FORMS) {
  test(`${form.name}: every box stays in view over the iPhone's keyboard while the person types in it`, async ({ browser }) => {
    const context = await browser.newContext();
    await withIphoneKeyboard(context);
    await signInOwner(context, 'es');
    const page = await context.newPage();
    await page.goto(`${A}${form.path}`);
    await settled(page);
    const where = await form.open(page);
    await settled(page);
    const boxes = await boxesOf(where);
    expect(boxes.length, 'boxes to type in').toBeGreaterThan(2);

    for (const [n, box] of boxes.entries()) {
      const name = `box ${n + 1} of ${boxes.length} («${(await box.getAttribute('aria-label')) ?? (await box.getAttribute('name')) ?? ''}»)`;
      // The keyboard leaves two boxes in a row on the same spot of the screen: tapped sooner, the second tap is a double tap
      // to the browser, which puts no cursor in the box.
      if (n > 0) await afterADoubleTap(page);
      const list = await listOpenedBy(page, box);
      await box.tap();
      await keyboardUp(page, KEYBOARD);
      await list.presented;
      await settled(page);
      await expect(box, `${name} has the cursor`).toBeFocused();
      const place = await placeOf(box);
      expect(place.top, `${name} is not above the screen`).toBeGreaterThanOrEqual(0);
      expect(place.bottom, `${name} ends over the keyboard, at ${SCREEN.height - KEYBOARD} px`).toBeLessThanOrEqual(place.inView);
      expect(place.reached, `${name} is not under anything (a finger there lands on ${place.hit})`).toBe(true);
      if ((await box.getAttribute('role')) === 'combobox') await expectListInView(box, name);
      if (await box.evaluate(takesWords)) {
        await box.pressSequentially('Abc');
        await expect(box, `what is typed reaches ${name}`).toHaveValue(/Abc$/);
      }
      if (n === boxes.length - 1) await capture(page, `${KEY}-${form.path.replaceAll('/', '-').slice(1)}-last-box`);
      await keyboardDown(page);
      await box.blur();
      await settled(page);
      await closeOpenList(page);
    }
    await context.close();
  });
}

/** How far down the page Safari may leave the part in view while the keyboard is up. */
const PANNED = 120;

const SEARCHES: { name: string; path: string; box: string; open: (page: Page) => Promise<unknown> }[] = [
  {
    name: 'in-a-window',
    path: '/customer/customers',
    box: 'customer-form-country',
    open: FORMS[0]!.open,
  },
  {
    name: 'in-a-page',
    path: '/service/settings',
    box: 'service-settings-default_tax_category',
    open: (page) => expect(shown(page).getByTestId('service-settings')).toBeVisible(),
  },
];

for (const size of [100, 110, 120]) {
  test(`at ${size} %, the list of a search box is in view over the iPhone's keyboard, and an option is chosen from it`, async ({ browser }) => {
    const context = await browser.newContext();
    await withIphoneKeyboard(context);
    await context.addInitScript(([key, value]) => localStorage.setItem(key, value), [INTERFACE_SIZE_KEY, String(size)] as const);
    await signInOwner(context, 'es');
    const page = await context.newPage();
    for (const search of SEARCHES) {
      await page.goto(`${A}${search.path}`);
      await settled(page);
      await search.open(page);
      await settled(page);
      const box = page.getByTestId(search.box).locator('input');
      const list = await listOpenedBy(page, box);
      await box.tap();
      await list.presented;
      await settled(page);
      await expectListInView(box, `${search.name}, before the keyboard`);
      for (const panned of [PANNED, 0]) {
        await keyboardUp(page, KEYBOARD, panned);
        await settled(page);
        await expectListInView(box, `${search.name}, the page panned ${panned} px`);
        const place = await placeOf(box);
        expect(place.bottom, `the box ${search.name} ends over the keyboard`).toBeLessThanOrEqual(place.inView);
      }
      const save = page.locator('.ep-form-modal__footer');
      if (await save.count()) expect((await placeOf(save)).bottom, 'the buttons of the window end over the keyboard').toBeLessThanOrEqual(SCREEN.height - KEYBOARD);
      await capture(page, `${KEY}-list-${search.name}-${size}`);
      const option = page.locator('ion-popover:not(.overlay-hidden)').getByRole('option').first();
      await expect(option, `an option to choose ${search.name}`).toBeVisible();
      const chosen = (await option.locator('ion-label').evaluate((label) => label.firstChild?.textContent ?? '')).trim();
      await option.tap({ timeout: 10_000 });
      await expect(box, `the option chosen ${search.name}`).toHaveValue(chosen);
      expect(chosen).not.toBe('');
      await keyboardDown(page);
      await settled(page);
    }
    await context.close();
  });
}
