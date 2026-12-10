// In Service the plan frames the zone's tables without scrolling: at 1440x900, on a landscape tablet (1280x800, and the
// Lenovo TB361FU's window in the app, 1280x761) and a portrait one (820x1180); on a 375x667 phone Service is the cards.
// A zone whose only table was placed at the bottom right of the plan shows that table, and a zone of 26 tables in six
// rows shows them all, compact where their labels do not fit, every text still legible. Whatever the size and the shape
// of a table, its texts are inside it and as large as on the other ones, in Service and in Edit plan. The zones this
// file makes are removed afterwards.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { signedInSpanish } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { settled } from './still';
import { ownerPage, post } from './service-helpers';

const ZONE = `E2E Frame ${Date.now().toString(36).toUpperCase()}`;
const SIZES = [
  { label: '1440', width: 1440, height: 900 },
  { label: '1280', width: 1280, height: 800 },
  { label: '1280x761', width: 1280, height: 761 },
  { label: '820', width: 820, height: 1180 },
  { label: '375', width: 375, height: 667 },
];
/** The sizes with a plan: the phone shows cards. */
const PLAN_SIZES = SIZES.filter(({ width }) => width > 375);
const CROWD = 26;
/** The smallest text a table may paint, in CSS pixels, and the smallest a table may be to take a finger. */
const MIN_TEXT = 9;
const MIN_TOUCH = 48;

function cleanUp(): void {
  const zones = "select id from table_zone where name like 'E2E Frame %'";
  const tables = `select id from table_table where zone_id in (${zones})`;
  psql(
    [
      `create temp table e2e_frame_sessions as select id, order_id from table_tablesession where table_id in (${tables})`,
      'delete from customer_orderlink where order_id in (select order_id from e2e_frame_sessions)',
      'delete from table_sessionmove where session_id in (select id from e2e_frame_sessions)',
      `delete from table_hold where table_id in (${tables})`,
      'delete from table_tablesession where id in (select id from e2e_frame_sessions)',
      'delete from sale_order where id in (select order_id from e2e_frame_sessions) and id not in (select order_id from sale_orderline) and id not in (select order_id from sale_sale where order_id is not null)',
      `delete from table_table where id in (${tables})`,
      `delete from table_zone where id in (${zones})`,
    ].join('; '),
  );
}

test.beforeAll(cleanUp);
test.afterAll(cleanUp);

interface Seen {
  /** How far the table sticks out of the box it is shown in, on each side (0 when it is whole inside). */
  outside: number;
  /** How far the box it is shown in can still scroll, across and down. */
  scroll: [number, number];
}

/** Where the table is against the plan's stage, or against the screen for the phone's cards. */
async function seen(page: Page, tableId: string): Promise<Seen> {
  return shown(page)
    .locator(`[data-testid="table-floor-tile-${tableId}"]`)
    .evaluate((tile) => {
      const stage = tile.closest<HTMLElement>('[data-testid="table-floor-stage"]');
      const frame = stage?.getBoundingClientRect() ?? { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
      const box = tile.getBoundingClientRect();
      const outside = Math.max(0, frame.left - box.left, frame.top - box.top, box.right - frame.right, box.bottom - frame.bottom);
      const scroll: [number, number] = stage
        ? [stage.scrollWidth - stage.clientWidth, stage.scrollHeight - stage.clientHeight]
        : [0, 0];
      return { outside: Math.round(outside), scroll };
    });
}

/** Shows the plan at `size`, captures it and says where the table is against what shows it. */
async function at(page: Page, tableId: string, { label, width, height }: (typeof SIZES)[number]): Promise<Seen> {
  await page.setViewportSize({ width, height });
  await expect(shown(page).locator(`[data-testid="table-floor-tile-${tableId}"]`)).toBeVisible();
  await settled(page);
  const where = await seen(page, tableId);
  await capture(page, `table-floor-frame-${label}`);
  return where;
}

test('A zone whose only table is at the bottom right of the plan shows it in Service without scrolling, at every size', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/table/floor-plan', { width: SIZES[0].width, height: SIZES[0].height });
  try {
    const zone = await post<{ id: string }>(context, '/table/zones', { name: ZONE });
    const table = await post<{ id: string }>(context, '/table/tables', { zone_id: zone.id, number: '1', position_x: 700, position_y: 500 });
    await page.reload();
    await shown(page).locator(`[data-testid=table-floor-zone-tab-${zone.id}]`).click();
    for (const size of SIZES) {
      expect(await at(page, table.id, size), `the table whole on the screen, unscrolled, at ${size.label}`).toEqual({ outside: 0, scroll: [0, 0] });
    }
  } finally {
    await context.close();
  }
});

interface Crowd {
  tiles: number;
  /** Tables that stick out of the stage, even by a pixel. */
  outside: number;
  /** How far the stage can still scroll, across and down. */
  scroll: [number, number];
  /** The smallest text painted on a table, and the smallest table. */
  smallestText: number;
  smallestTile: number;
}

/** Every table of the plan against its stage, with the smallest text and the smallest table painted. */
async function crowd(page: Page): Promise<Crowd> {
  return shown(page)
    .locator('[data-testid="table-floor-stage"]')
    .evaluate((stage) => {
      const frame = stage.getBoundingClientRect();
      const tiles = [...stage.querySelectorAll<HTMLElement>('[data-testid^="table-floor-tile-"]')];
      const inside = (box: DOMRect) =>
        box.left >= frame.left - 0.5 && box.top >= frame.top - 0.5 && box.right <= frame.right + 0.5 && box.bottom <= frame.bottom + 0.5;
      const texts = tiles.flatMap((tile) =>
        [...tile.querySelectorAll<HTMLElement>('span')].filter(
          (span) => span.getClientRects().length > 0 && [...span.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim()),
        ),
      );
      const buttons = tiles.map((tile) => tile.querySelector('button')!.getBoundingClientRect());
      return {
        tiles: tiles.length,
        outside: tiles.filter((tile) => !inside(tile.getBoundingClientRect())).length,
        scroll: [stage.scrollWidth - stage.clientWidth, stage.scrollHeight - stage.clientHeight] as [number, number],
        smallestText: Math.min(...texts.map((span) => parseFloat(getComputedStyle(span).fontSize))),
        smallestTile: Math.round(Math.min(...buttons.flatMap((box) => [box.width, box.height])) * 10) / 10,
      };
    });
}

test('A zone of 26 tables in six rows shows them all in Service without scrolling, legible, on a landscape tablet and every size with a plan', async ({
  browser,
}) => {
  const { context, page } = await ownerPage(browser, '/table/floor-plan', { width: PLAN_SIZES[0].width, height: PLAN_SIZES[0].height });
  try {
    const zone = await post<{ id: string }>(context, '/table/zones', { name: `${ZONE} Crowd` });
    const { rows } = await post<{ rows: { id: string }[] }>(context, '/table/tables/bulk_create', { zone_id: zone.id, count: CROWD });
    // Some tables in each state, for the captures to show how a compact table says it.
    for (const at of [0, 6]) await post(context, '/table/sessions/open', { table_id: rows[at].id, guests_count: 3 });
    await post(context, '/table/tables/update', { id: rows[12].id, blocked: true }, 200);
    await page.reload();
    await shown(page).locator(`[data-testid=table-floor-zone-tab-${zone.id}]`).click();
    for (const { label, width, height } of PLAN_SIZES) {
      await page.setViewportSize({ width, height });
      await expect(shown(page).locator('[data-testid^="table-floor-tile-"]')).toHaveCount(CROWD);
      await settled(page);
      const where = await crowd(page);
      await capture(page, `table-floor-frame-crowd-${label}`);
      expect(where, `every table on the stage, unscrolled, at ${label}`).toMatchObject({ tiles: CROWD, outside: 0, scroll: [0, 0] });
      expect(where.smallestText, `the smallest text on a table at ${label}`).toBeGreaterThanOrEqual(MIN_TEXT);
      expect(where.smallestTile, `the smallest table at ${label}`).toBeGreaterThanOrEqual(MIN_TOUCH);
    }
  } finally {
    await context.close();
  }
});

/** A zone with a table of every size and shape a business draws: the usual square first, then the ones unlike it. */
const SHAPES: { number: string; position_x: number; position_y: number; seated?: number; [field: string]: string | number | undefined }[] = [
  { number: 'ZZA-1', position_x: 16, position_y: 16 },
  { number: 'ZZA-12', shape: 'rectangle', width: 160, capacity: 8, position_x: 104, position_y: 16 },
  { number: 'ZZA-3', shape: 'round', position_x: 280, position_y: 16 },
  { number: 'ZZA-4', shape: 'rectangle', position_x: 368, position_y: 16 },
  { number: 'Terraza 20', position_x: 456, position_y: 16 },
  { number: '6', shape: 'rectangle', height: 160, capacity: 8, seated: 3, position_x: 16, position_y: 104 },
  { number: '7', shape: 'round', width: 144, height: 144, capacity: 10, seated: 4, position_x: 104, position_y: 104 },
  { number: 'ZZA-8', shape: 'rectangle', width: 40, height: 160, capacity: 2, position_x: 280, position_y: 104 },
  { number: '9', width: 48, height: 48, capacity: 2, position_x: 368, position_y: 104 },
  { number: 'Terraza 21', shape: 'round', position_x: 456, position_y: 104 },
  { number: 'B1', width: 24, height: 24, capacity: 1, position_x: 368, position_y: 200 },
];
/** The ones with room for a number as large as the usual table's. */
const ROOMY = ['ZZA-1', 'ZZA-12', '6', '7'];

interface Texts {
  /** Texts that leave the table they are painted on, by the table's number. */
  outside: string[];
  /** Labels painted over their own table or its seats, by its number. */
  covered: string[];
  /** The size of each table's number, and the sizes the labels under the tables are painted at. */
  numbers: Record<string, number>;
  labels: number[];
  smallest: number;
}

/** Where every text of the plan is painted against its own table, and how large. */
async function texts(page: Page): Promise<Texts> {
  return shown(page)
    .locator('[data-testid="table-floor-stage"]')
    .evaluate((stage) => {
      const size = (element: Element) => Math.round(parseFloat(getComputedStyle(element).fontSize) * 10) / 10;
      // The letters themselves: a line of text is taller than what is written on it.
      const written = (element: Element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const half = size(element) * 0.36;
        return [...range.getClientRects()].map(({ left, right, top, bottom }) => ({ left, right, top: (top + bottom) / 2 - half, bottom: (top + bottom) / 2 + half }));
      };
      type Edges = ReturnType<typeof written>[number];
      const within = (text: Edges, table: DOMRect, round: boolean) => {
        if (!round) return text.left >= table.left && text.right <= table.right && text.top >= table.top && text.bottom <= table.bottom;
        const across = (x: number) => (x - (table.left + table.right) / 2) / (table.width / 2);
        const down = (y: number) => (y - (table.top + table.bottom) / 2) / (table.height / 2);
        return [text.left, text.right].every((x) => [text.top, text.bottom].every((y) => across(x) ** 2 + down(y) ** 2 <= 1));
      };
      const crosses = (a: Edges, b: DOMRect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      const found: Texts = { outside: [], covered: [], numbers: {}, labels: [], smallest: Infinity };
      for (const tile of stage.querySelectorAll('[data-testid^="table-floor-tile-"]')) {
        const button = tile.querySelector('button')!;
        const number = tile.querySelector('[data-part="number"]')!;
        const name = number.textContent!.trim();
        const round = getComputedStyle(button).borderRadius === '50%';
        const inside = [...button.querySelectorAll('span')].filter((span) => span.getClientRects().length > 0);
        if (inside.some((span) => written(span).some((text) => !within(text, button.getBoundingClientRect(), round)))) found.outside.push(name);
        found.numbers[name] = size(number);
        const label = tile.querySelector('[data-part="status"]');
        if (label) {
          const drawn = [button, ...tile.querySelectorAll('[data-part="seat"]')].map((part) => part.getBoundingClientRect());
          if (written(label).some((text) => drawn.some((part) => crosses(text, part)))) found.covered.push(name);
          found.labels.push(size(label));
        }
        found.smallest = Math.min(found.smallest, ...[...inside, ...(label ? [label] : [])].map(size));
      }
      return found;
    });
}

test('A table of any size and shape has its number and its status inside it, as large as on the other tables, in Service and in Edit plan', async ({
  browser,
}) => {
  // In Spanish, whose «Disponible» is longer than the English word.
  const { context, page } = await signedInSpanish(browser, { width: PLAN_SIZES[0].width, height: PLAN_SIZES[0].height }, '/table/floor-plan');
  try {
    const zone = await post<{ id: string }>(context, '/table/zones', { name: `${ZONE} Shapes` });
    for (const { seated, ...table } of SHAPES) {
      const { id } = await post<{ id: string }>(context, '/table/tables', { zone_id: zone.id, ...table });
      if (seated) await post(context, '/table/sessions/open', { table_id: id, guests_count: seated });
    }
    await page.reload();
    for (const mode of ['service', 'edit']) {
      await page.setViewportSize({ width: PLAN_SIZES[0].width, height: PLAN_SIZES[0].height });
      await shown(page).locator(`[data-testid=table-floor-mode-${mode}]`).click();
      await shown(page).locator(`[data-testid=table-floor-zone-tab-${zone.id}]`).click();
      for (const { label, width, height } of PLAN_SIZES) {
        await page.setViewportSize({ width, height });
        await expect(shown(page).locator('[data-testid^="table-floor-tile-"]')).toHaveCount(SHAPES.length);
        await settled(page);
        const seen = await texts(page);
        await capture(page, `table-floor-frame-shapes-${mode}-${label}`);
        const usual = seen.numbers['ZZA-1'];
        const at = `in ${mode} at ${label}`;
        expect.soft(seen.outside, `tables whose texts leave them ${at}`).toEqual([]);
        expect.soft(seen.covered, `tables whose label is over them or their seats ${at}`).toEqual([]);
        expect.soft(ROOMY.map((number) => seen.numbers[number]), `the numbers of the tables with room ${at}`).toEqual(ROOMY.map(() => usual));
        expect.soft(Math.max(...Object.values(seen.numbers)), `the largest number ${at}`).toBe(usual);
        expect.soft(new Set(seen.labels).size, `sizes of the labels under the tables ${at}`).toBeLessThanOrEqual(1);
        expect.soft(seen.smallest, `the smallest text ${at}`).toBeGreaterThanOrEqual(MIN_TEXT);
      }
    }
  } finally {
    await context.close();
  }
});
