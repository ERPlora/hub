// The screens of the Google Play listing, in their order, each opened as a person would and waited for until its data
// is painted: no spinner, no skeleton, every picture loaded. The Home goes only where its apps fill the screen: under
// them, a business in Spain is asked to set up VeriFactu until it files in the AEAT's production environment, which a
// stack never does, and VeriFactu never goes off once on. On the 10-inch tablet that list shows below the apps.
import { type BrowserContext, expect, type Page } from '@playwright/test';

import { api } from './hub-api';
import { LOADING, scrolledTo, shown } from './page-on-view';
import { type Showcase } from './play-store-business';
import { type PlayDevice, type PlayDeviceKey } from './play-store-devices';
import { rowAction } from './service-helpers';
import { tillGrid, tillReady } from './sale-helpers';
import { openWhenFree } from './busy-page';

export interface Where {
  page: Page;
  context: BrowserContext;
  origin: string;
  showcase: Showcase;
  device: PlayDevice;
}

export interface Screen {
  slug: string;
  /** The devices it is taken on; every one when not given. */
  devices?: readonly PlayDeviceKey[];
  show: (where: Where) => Promise<void>;
}

async function opened(page: Page, route: string): Promise<void> {
  await openWhenFree({ goto: () => page.goto(route) }, route);
  await expect(shown(page)).not.toHaveClass(/ion-page-invisible/);
}

/** Every picture on screen loaded: those the screen shows, scroll boxes' clipping included (an IntersectionObserver's
 *  first answer); a list's rows further down load their pictures when scrolled to. */
function picturesOnScreenLoaded(page: Page): Promise<boolean> {
  return page.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        const images = [...document.images];
        if (images.length === 0) return resolve(true);
        const observer = new IntersectionObserver((entries) => {
          observer.disconnect();
          const shown = entries.filter((entry) => entry.isIntersecting).map((entry) => entry.target as HTMLImageElement);
          resolve(shown.every((img) => img.complete && img.naturalWidth > 0));
        });
        for (const img of images) observer.observe(img);
      }),
  );
}

/** Nothing loading on screen and every picture on it loaded. */
async function painted(page: Page): Promise<void> {
  await expect(page.locator(LOADING)).toHaveCount(0);
  await expect.poll(() => picturesOnScreenLoaded(page)).toBe(true);
}

/** The Home with every app of the business: a phone folds them behind «View all apps», which opens them. */
async function home({ page, showcase }: Where): Promise<void> {
  await opened(page, '/');
  await expect(shown(page).getByText(showcase.name, { exact: true })).toBeVisible();
  await expect(shown(page).locator('[data-testid=home-my-app]').first()).toBeVisible();
  const all = shown(page).locator('[data-testid=home-my-apps-all]');
  if (await all.isVisible()) await all.click();
  await expect(all).toBeHidden();
  // The pointer off the tile that took the place of «View all apps», so that it is not painted as pressed.
  await shown(page).getByText(showcase.name, { exact: true }).hover();
  await expect(shown(page).locator('[data-testid=setup-card]')).not.toBeInViewport();
}

/** The till. On the 10-inch tablet, beside the catalogue, with the showcase's check on it (tapped tile by tile the first
 *  time); on a phone the catalogue alone, whose check waits behind the cart button. The 7-inch tablet lying down goes
 *  without it: its check has no room for a line, and cuts even the text it shows when empty. */
async function till({ page, context, origin, showcase, device }: Where): Promise<void> {
  await opened(page, '/sale/pos');
  await tillReady(page);
  if (device.key === 'phone') return;
  const total = shown(page).locator('[data-testid=pos-total]');
  const cents = async () => Number(((await total.textContent()) ?? '').replace(/\D/g, '') || 0);
  if ((await shown(page).locator('[data-testid^=pos-line-]').count()) === 0) {
    const products = await api<{ rows: { id: string; sku: string; price: number }[] }>(context, origin, 'GET', '/inventory/products?limit=100');
    const bySku = new Map(products.data.rows.map((row) => [row.sku, row]));
    let expected = 0;
    for (const [sku, quantity] of showcase.check) {
      const product = bySku.get(sku)!;
      for (let tap = 0; tap < quantity; tap++) {
        await shown(page).locator(`[data-testid=pos-product-${product.id}]`).click();
        // Each tap waits for the total the server works out with it: a tap during the last one's answer was lost.
        expected += product.price;
        await expect.poll(cents, `the check's total with ${sku}`).toBe(expected);
      }
    }
  }
  await expect.poll(cents, 'the check has its total').toBeGreaterThan(0);
  await tillGrid(page).evaluate((grid) => {
    for (let box: Element | null = grid; box; box = box.parentElement) box.scrollTop = 0;
  });
}

async function floor({ page }: Where): Promise<void> {
  await opened(page, '/table/floor-plan');
  await expect(shown(page).locator('[data-testid^=table-floor-tile-]').first()).toBeVisible();
}

async function kitchen({ page, showcase }: Where): Promise<void> {
  await opened(page, '/kitchen/display');
  const tickets = () =>
    shown(page)
      .locator('[data-testid^=kitchen-card-]')
      .evaluateAll((cards) => cards.filter((card) => /^kitchen-card-[0-9a-f-]{36}$/.test(card.getAttribute('data-testid') ?? '')).length);
  await expect.poll(tickets).toBe(showcase.eating.length);
}

async function customers({ page, showcase }: Where): Promise<void> {
  await opened(page, '/customer/customers');
  const first = [...showcase.customers].sort((a, b) => a.localeCompare(b, showcase.lang))[0];
  await expect(shown(page).getByText(first, { exact: true }).first()).toBeVisible();
}

/** The invoices and tickets, the newest on top: its number, which every size shows. */
async function invoices({ page, context, origin }: Where): Promise<void> {
  await opened(page, '/invoice/invoices');
  const newest = await api<{ rows: { number: string }[] }>(context, origin, 'GET', '/invoice/invoices?limit=1');
  await expect(shown(page).getByText(newest.data.rows[0].number, { exact: true }).first()).toBeVisible();
}

/** The receipt of the latest check paid by a customer, with the VeriFactu QR it carries in view. */
async function receipt({ page, context, origin }: Where): Promise<void> {
  await opened(page, '/sale/sales');
  const sales = await api<{ rows: { id: string; customer_name: string }[] }>(context, origin, 'GET', '/sale/sales?limit=20');
  const sale = sales.data.rows.find((row) => row.customer_name);
  if (!sale) throw new Error('No paid check with a customer to show its receipt');
  await rowAction(page, 'sales-table', sale.id, 'document');
  const qr = page.locator('[data-testid=sale-document-modal] [data-testid=sale-receipt-qr]');
  await expect(qr.locator('img')).toBeVisible();
  // A short screen shows the top of the paper first: down to its QR, which is what the picture is for.
  await scrolledTo(qr);
  // Not a whole 1: the box's measures are fractional, and a phone's paper ends a fraction of a pixel under its QR.
  await expect(qr).toBeInViewport({ ratio: 0.98 });
}

async function inventory({ page }: Where): Promise<void> {
  await opened(page, '/inventory/products');
  await expect(shown(page).locator('img').first()).toBeVisible();
}

const ready = (show: (where: Where) => Promise<void>) => async (where: Where) => {
  await show(where);
  await painted(where.page);
};

export const SCREENS: readonly Screen[] = [
  { slug: 'home', devices: ['phone', 'tablet-7'], show: ready(home) },
  { slug: 'pos', devices: ['phone', 'tablet-10'], show: ready(till) },
  { slug: 'tables', show: ready(floor) },
  { slug: 'kitchen', show: ready(kitchen) },
  { slug: 'customers', show: ready(customers) },
  { slug: 'invoices', show: ready(invoices) },
  { slug: 'verifactu-receipt', show: ready(receipt) },
  { slug: 'inventory', show: ready(inventory) },
];

/** The screens `device` shows, each with its place in that device's set, from 1. */
export function screensOf(device: PlayDeviceKey): { screen: Screen; position: number }[] {
  return SCREENS.filter((screen) => !screen.devices || screen.devices.includes(device)).map((screen, index) => ({
    screen,
    position: index + 1,
  }));
}
