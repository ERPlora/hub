// What the specs of Automations' flows (flow-flows.spec.ts and flow-flows.app-words.spec.ts) share: the run's tag and
// its cleaning, the owner signed in in Spanish, and the editor's lists searched by their words.
import { type Browser, expect, type Locator, type Page, test } from '@playwright/test';

import { login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { choose } from './flow-helpers';

export const TAG = 'E2E FlowF';
/** Automations made from a card of the gallery: they carry the card's name, so they go by their ids. */
export const fromCards: string[] = [];

function cleanUp(): void {
  const ids = fromCards.filter((id) => /^[0-9a-f-]{36}$/.test(id)).map((id) => `'${id}'`);
  const flows = `select id from flow_flow where name like '${TAG}%'${ids.length ? ` or id in (${ids.join(', ')})` : ''}`;
  psql(
    [
      `delete from flow_draft where name like '${TAG}%' or flow_id in (${flows})`,
      `delete from flow_flowrun where flow_id in (${flows})`,
      `delete from flow_flow where id in (${flows})`,
      `delete from task_task where title like '${TAG}%'`,
    ].join('; '),
  );
}

/** Registers the hooks of a spec that makes automations: what is tagged `TAG` or came from a card goes before and after. */
export function flowFlowsAroundTheFile(): void {
  test.beforeAll(cleanUp);
  test.afterAll(cleanUp);
}

/** Runs `steps` signed in as the owner of hub `a`, in Spanish; the session goes with them. */
export async function asSpanishOwner(
  browser: Browser,
  viewport: { width: number; height: number },
  steps: (page: Page) => Promise<void>,
): Promise<void> {
  const context = await browser.newContext({ baseURL: A, viewport, locale: 'es-ES' });
  const page = await context.newPage();
  try {
    await login(page, A, '/');
    await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
    await steps(page);
  } finally {
    await context.close();
  }
}

/** `asSpanishOwner` on the editor of a new automation. */
export async function inSpanishEditor(
  browser: Browser,
  viewport: { width: number; height: number },
  steps: (page: Page, editor: Locator) => Promise<void>,
): Promise<void> {
  await asSpanishOwner(browser, viewport, async (page) => {
    await page.goto(`${A}/flow/automations/new`);
    await expect(page.locator('html')).toHaveAttribute('lang', /^es/);
    // The owner's Spanish session for the fleet's visual sweep (`ui-clip-sweep.sh --storage-state`), when asked.
    if (process.env.E2E_SAVE_STORAGE_STATE) await page.context().storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
    const editor = shown(page);
    await expect(editor.locator('[data-testid=flow-editor-nosteps]')).toBeVisible();
    await steps(page, editor);
  });
}

/** Opens the list of the `Combo` `testid` (once open, it covers its own field) filtered by `query`; its options. */
export async function search(page: Page, testid: string, query: string): Promise<Locator> {
  const input = shown(page).locator(`[data-testid=${testid}] input`);
  if ((await input.getAttribute('aria-expanded')) !== 'true') await input.click();
  await input.fill(query);
  return page.locator(`[data-testid^=${testid}-option-]`);
}

/** FLOW-F10: opens «Cuando pase esto…» of the editor on «Pasa algo», with «Elige qué pasa» ready. */
export async function onSomethingHappens(page: Page, editor: Locator): Promise<void> {
  await editor.locator('[data-testid=flow-trigger-open]').click();
  await choose(page, 'flow-trigger-kind', 'Pasa algo');
}

/** In the list of the `Combo` `testid`, `never` finds nothing and `query` finds each of `options`, by its id and with its
 *  words: an app's own word goes into Automations, never another one. */
export async function goesByItsWords(
  page: Page,
  testid: string,
  never: string,
  query: string,
  options: Array<[string, string]>,
): Promise<void> {
  await expect(await search(page, testid, never)).toHaveCount(0);
  await search(page, testid, query);
  for (const [option, words] of options) {
    await expect(page.locator(`[data-testid="${testid}-option-${option}"]`)).toContainText(words);
  }
}
