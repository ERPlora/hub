// The assistant proposing on the open sheet of a quote (INVOICE-F40), in Chrome. With its turn played by the spec (the
// answer stream the Hub sends, so the page's tool runs as in a real turn), at three sizes: asked «añade una partida de
// pintura de 45 €», the item waits on the sheet marked as proposed, with Accept and Undo, and the total changes only
// once it is accepted; another one undone leaves the sheet as it was, and proposing saves nothing. With the panel open
// the sheet takes its narrow view by its own width, so no figure of a row is cut; on a window narrower than a tablet's
// the paper keeps its narrow margins whatever its desk measures. «Stop» while the round after the
// page's call, with a read of the Hub asked at once, is on its way leaves what the page did and lets the person ask
// again. Through the stack's SaaS and its e2e provider (README «El asistente»), the page's call goes through the real
// gateway, the round after it spends no message, and a price it cannot read proposes nothing.
// flow: INVOICE-F40, INVOICE-F36
import { writeFileSync } from 'node:fs';

import { expect, type Locator, type Page, test } from '@playwright/test';

import { ask, lastAnswer, panel, send } from './assistant-panel';
import { saasSql } from './assistant-real';
import { A, capture, login, shown, untilStill } from './helpers';
import { chats, panelSpec } from './provider-helpers';
import { openAssistant } from './topbar';

const SIZES = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
];
const TOOL = 'invoice_sheet_propose';
const PAINT = { rows: [{ description: 'Pintura', price: 45 }] };

type Call = { call_id: string; name: string; arguments: string };
type Body = { messages: { role: string; content?: unknown; tool_call_id?: string }[]; page_tools?: { name: string }[]; pending?: Call[] };

const sse = (...frames: unknown[]) => frames.map((frame) => `data: ${JSON.stringify(frame)}\n\n`).join('');
const done = (append: unknown[], pending: Call[] = []) => sse({ type: 'done', append, pending, continuation: pending.length ? 'next' : null, web: false, sources: [] });
const says = (text: string) => sse({ type: 'text', text }) + done([{ role: 'assistant', content: text }]);
const call = (id: string, name: string, args: unknown): Call => ({ call_id: id, name, arguments: JSON.stringify(args) });
const asks = (...calls: Call[]) =>
  done([{ role: 'assistant', content: '', tool_calls: calls.map((c) => ({ id: c.call_id, type: 'function', function: { name: c.name, arguments: c.arguments } })) }], calls);

/** The turn played by the spec: each round answered by the next of `script`; `null` holds the round until `release`. */
function playedTurn(page: Page) {
  const bodies: Body[] = [];
  const script: (string | null)[] = [];
  let release = () => {};
  void page.route('**/api/assistant/turn', async (route) => {
    bodies.push(route.request().postDataJSON() as Body);
    const answer = script.shift();
    if (answer) return route.fulfill({ status: 200, contentType: 'text/event-stream', body: answer });
    await new Promise<void>((resolve) => (release = resolve));
    await route.abort().catch(() => undefined);
  });
  const offered = (round: number) => bodies[round]?.page_tools?.map((tool) => tool.name);
  return { bodies, script, offered, release: () => release() };
}

const sheet = (page: Page): Locator => shown(page).locator('[data-testid=quote-sheet-paper]');
const total = (page: Page): Locator => sheet(page).locator('[data-testid=sheet-totals-total]');
const proposal = (page: Page, id: number): Locator => sheet(page).locator(`[data-testid=sheet-proposal-${id}]`);

/** A capture of the page as it is, kept with the test's results too. */
async function keep(page: Page, name: string): Promise<void> {
  writeFileSync(test.info().outputPath(`${name}.png`), await capture(page, `INVOICE-F40-${name}`));
}

async function closePanel(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveAttribute('data-open', 'false');
  await untilStill(page, 'the sheet, the panel closed');
}

/** The figures of the table's rows that do not fit their cell, as `text (needs > has)`: the width of the text against its
 *  cell's box without borders and padding (an input's clientWidth is not its box in Chrome). Hidden cells are left out. */
function cutFigures(page: Page): Promise<string[]> {
  return sheet(page)
    .locator('.sheet-row__qty, .sheet-row__price, .sheet-row__rate, .sheet-row__amount')
    .evaluateAll((cells) => {
      const ruler = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;
      const px = (style: CSSStyleDeclaration, ...sides: string[]) => sides.reduce((sum, side) => sum + parseFloat(style.getPropertyValue(side)), 0);
      return cells.flatMap((cell) => {
        const text = cell instanceof HTMLInputElement ? cell.value : (cell.textContent ?? '').trim();
        const width = cell.getBoundingClientRect().width;
        if (!text || !width) return [];
        const style = getComputedStyle(cell);
        ruler.font = style.font;
        const needs = ruler.measureText(text).width;
        const has = width - px(style, 'border-left-width', 'border-right-width', 'padding-left', 'padding-right');
        return needs > has + 0.5 ? [`${text} (${needs.toFixed(1)} > ${has.toFixed(1)})`] : [];
      });
    });
}

async function newQuote(page: Page): Promise<void> {
  await login(page, A, '/invoice/quotes/new');
  await expect(sheet(page)).toBeVisible();
  await sheet(page).locator('[data-testid=sheet-row-1-description]').fill('Lijado');
  await sheet(page).locator('[data-testid=sheet-row-1-price]').fill('45');
  await untilStill(page, 'the new quote');
}

for (const size of SIZES) {
  test(`a partida proposed on the open quote waits for Accept or Undo, at ${size.width}`, async ({ page }) => {
    await page.setViewportSize(size);
    const turn = playedTurn(page);
    const saves: string[] = [];
    page.on('request', (request) => request.method() !== 'GET' && request.url().includes('/api/invoice/') && saves.push(request.url()));
    await newQuote(page);
    await expect(total(page)).toContainText(/54[.,]45/);

    await openAssistant(page);
    turn.script.push(asks(call('p1', TOOL, PAINT)), says('He propuesto «Pintura» al final de la tabla.'));
    await ask(page, 'añade una partida de pintura de 45 €');
    expect(turn.offered(0)).toEqual([TOOL]);
    expect(turn.bodies[1].pending).toBeUndefined();
    expect(turn.bodies[1].messages.at(-1)).toMatchObject({ role: 'tool', tool_call_id: 'p1', content: expect.stringContaining('"where":"at the end of the table"') });
    await expect(lastAnswer(page)).toContainText('He propuesto');
    if (size.width > 400) {
      await untilStill(page, 'the sheet beside the panel');
      expect(await cutFigures(page)).toEqual([]);
      await keep(page, `panel-${size.width}x${size.height}`);
    }

    await closePanel(page);
    await expect(proposal(page, 1)).toContainText('Pintura');
    await expect(proposal(page, 1).locator('[data-testid=sheet-proposal-1-accept]')).toBeVisible();
    await expect(proposal(page, 1).locator('[data-testid=sheet-proposal-1-undo]')).toBeVisible();
    await expect(total(page)).toContainText(/54[.,]45/);
    expect(await cutFigures(page)).toEqual([]);
    const tops = await proposal(page, 1).locator('.sheet-row__price, .sheet-row__amount').evaluateAll((cells) => cells.map((cell) => Math.round(cell.getBoundingClientRect().top)));
    expect(new Set(tops).size, 'the proposed item’s price and amount on one line').toBe(1);
    await proposal(page, 1).scrollIntoViewIfNeeded();
    await keep(page, `proposed-${size.width}x${size.height}`);

    await proposal(page, 1).locator('[data-testid=sheet-proposal-1-accept]').click();
    await expect(proposal(page, 1)).toHaveCount(0);
    await expect(total(page)).toContainText(/108[.,]90/);
    await expect(sheet(page).locator('.sheet-row--item')).toHaveCount(2);

    await openAssistant(page);
    turn.script.push(asks(call('p2', TOOL, { rows: [{ description: 'Barniz', price: 10 }] })), says('He propuesto «Barniz».'));
    await ask(page, 'y otra de barniz a 10');
    await closePanel(page);
    await proposal(page, 2).locator('[data-testid=sheet-proposal-2-undo]').click();
    await expect(proposal(page, 2)).toHaveCount(0);
    await expect(total(page)).toContainText(/108[.,]90/);
    await expect(sheet(page).locator('.sheet-row--item')).toHaveCount(2);
    expect(saves).toEqual([]);
  });
}

test('on a window between a phone’s and a tablet’s the paper keeps its narrow margins', async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 900 });
  await newQuote(page);
  expect(await sheet(page).evaluate((paper) => getComputedStyle(paper).paddingLeft)).toBe('16px');
});

test('«Stop» while the round after the page’s call, with a read of the Hub, is on its way keeps what the page did', async ({ page }) => {
  const turn = playedTurn(page);
  await newQuote(page);
  await openAssistant(page);
  turn.script.push(asks(call('h1', 'invoice__quote__list', {}), call('p1', TOOL, PAINT)), null);
  await ask(page, 'mira mis presupuestos y añade una partida de pintura de 45 €', { settle: false });
  await expect.poll(() => turn.bodies.length).toBe(2);
  expect(turn.bodies[1].pending?.map((pending) => pending.name)).toEqual(['invoice__quote__list']);
  expect(turn.bodies[1].messages.at(-1)).toMatchObject({ role: 'tool', tool_call_id: 'p1' });
  await panel(page).locator('[data-testid="assistant-stop"]').click();
  await expect(send(page)).toBeVisible();
  turn.release();

  turn.script.push(says('De acuerdo.'));
  await ask(page, 'gracias');
  await expect(lastAnswer(page)).toContainText('De acuerdo.');
  expect(turn.offered(2)).toEqual([TOOL]);
  await closePanel(page);
  await expect(proposal(page, 1)).toContainText('Pintura');
  await expect(total(page)).toContainText(/54[.,]45/);
});

test.describe('through the real gateway', () => {
  const provider = panelSpec();
  const spent = () => saasSql("select coalesce(sum(messages), 0) from assistant_assistantusage u join hubs_hub h on h.id = u.hub_id where h.slug = 'a'");

  test('the page’s call goes through erplora.com, the round after it spends no message, and a price it cannot read proposes nothing', async ({ page }) => {
    await newQuote(page);
    await openAssistant(page);
    await ask(page, `E2E-ASK ${TOOL} ${JSON.stringify(PAINT)}`);
    await expect(lastAnswer(page)).toHaveText(/^(Done\.|Hecho\.)$/);
    expect(spent()).toBe('1');
    const tools = chats(provider()).map(({ body }) => (body as { tools: { function: { name: string } }[] }).tools.map((tool) => tool.function.name));
    expect(tools.length).toBeGreaterThan(1);
    expect(tools.every((names) => names.includes(TOOL))).toBe(true);

    await ask(page, `E2E-ASK ${TOOL} ${JSON.stringify({ rows: [{ description: 'Barniz', price: 'barato' }] })}`);
    await expect(lastAnswer(page)).toHaveText(/^(I have not done it\.|No lo he hecho\.)$/);
    await closePanel(page);
    await expect(sheet(page).locator('.sheet-proposal')).toHaveCount(1);
    await expect(proposal(page, 1)).toContainText('Pintura');
    await expect(total(page)).toContainText(/54[.,]45/);
  });
});
