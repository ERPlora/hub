// What the specs of Automations share (apps/flow): a signed-in context in a size, picking in an `IonSelect`
// popover, confirming a dialog, the id of the automation the editor shows, and the API setup of an
// automation (the screens under test build their own steps; the API only sets the stage).
import { execFileSync } from 'node:child_process';

import { type Browser, type BrowserContext, expect, type Locator, type Page } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { openWhenFree } from './busy-page';
import { capture } from './captures';
import { api } from './hub-api';
import { login, saveSessionForTheSweep, signedInSpanish } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { HUB_DIR } from './paths';
import { psql } from './psql';
import { type Credentials, OWNER } from './saas-sign-in';
import { noHorizontalScroll } from './schedule-helpers';
import { A } from './stack';
import { type CatalogShape, catalogNames, internalCodesIn, internalCodesInValues } from '../../apps/flow/frontend/__tests__/internal-codes';
import { saidTwice } from '../../apps/flow/frontend/__tests__/said-twice';
import { settledCapture } from './screen';
import { toastSaying } from './toast-helpers';
import { OUTBOUND_AT_ONCE } from './whatsapp-helpers';

export async function signedIn(
  browser: Browser,
  next: string,
  viewport: { width: number; height: number },
  credentials: Credentials = OWNER,
) {
  const context = await browser.newContext({ baseURL: A, viewport, locale: 'en-US' });
  const page = await context.newPage();
  await login(page, A, next, credentials);
  return { context, page };
}

/** Picks `text` in the popover of the `IonSelect` `testid` of the page shown. */
export async function choose(page: Page, testid: string, text: string): Promise<void> {
  await shown(page).locator(`[data-testid="${testid}"]`).click();
  const popover = page.locator('ion-popover.select-popover:not(.overlay-hidden)');
  await popover.locator('ion-radio', { hasText: text }).first().click();
  await expect(popover).toHaveCount(0);
}

/** The editor of a new automation, read in `language`: its cookie set, the page opened and answering in it. */
export async function newAutomationIn(page: Page, language: string): Promise<Locator> {
  await page.context().addCookies([{ name: 'django_language', value: language, domain: new URL(A).hostname, path: '/' }]);
  await openWhenFree(page, `${A}/flow/automations/new`);
  await expect(page.locator('html')).toHaveAttribute('lang', new RegExp(`^${language}`));
  return shown(page);
}

/** The owner signed in at `viewport` with the apps of `apps` on, given to `run`; what it turned on is turned off after
 *  it, whatever happens (the words specs of each app); with the Hub in Spanish when `spanish`. */
export async function withAppsOn(
  stage: { browser: Browser; viewport: { width: number; height: number }; apps: readonly string[]; spanish?: boolean },
  run: (page: Page, context: BrowserContext) => Promise<void>,
): Promise<void> {
  const { context, page } = stage.spanish ? await signedInSpanish(stage.browser, stage.viewport, '/') : await signedIn(stage.browser, '/', stage.viewport);
  const turnedOn: string[] = [];
  try {
    await turnOnMissing(context, A, stage.apps, turnedOn);
    await run(page, context);
  } finally {
    await turnOffTurnedOn(context, A, turnedOn);
    await context.close();
  }
}

/** The editor of a new automation in `language`, with the list of what starts it when something happens (`happens`:
 *  those words in `language`) open. */
export async function eventsOpenIn(page: Page, language: string, happens: string): Promise<Locator> {
  const editor = await newAutomationIn(page, language);
  await editor.locator('[data-testid=flow-trigger-open]').click();
  await choose(page, 'flow-trigger-kind', happens);
  await editor.locator('[data-testid=flow-trigger-event] input').click();
  return editor;
}

/** The option `id` of the list `list` open on the page. */
export const option = (page: Page, list: string, id: string): Locator => page.locator(`[data-testid="${list}-option-${id}"]`);

/** Step `step` of `editor`, a look-up of `operation`, which the list of reads offers as `said`. */
export async function lookUp(editor: Locator, step: string, read: { operation: string; said: string }): Promise<void> {
  const page = editor.page();
  await editor.locator('[data-testid=flow-editor-add-query]').click();
  await editor.locator(`[data-testid=flow-step-action-${step}] input`).click();
  await expect(option(page, `flow-step-action-${step}`, read.operation)).toHaveText(read.said);
  await option(page, `flow-step-action-${step}`, read.operation).click();
}

/** The editor of a new automation, read in `language`, whose first step, `s1`, is a look-up of `operation`. */
export async function newLookUpIn(page: Page, language: string, operation: string): Promise<Locator> {
  const editor = await newAutomationIn(page, language);
  await editor.locator('[data-testid=flow-editor-add-query]').click();
  await editor.locator('[data-testid=flow-step-action-s1] input').click();
  await option(page, 'flow-step-action-s1', operation).click();
  return editor;
}

/** In `editor`, its start chosen: a look-up of each of `steps.reads`, then a command whose list offers `steps.action` as
 *  said (and each of `steps.others`, in view with nothing overflowing and captured as its `shot`), which becomes a task
 *  whose title opens «Which data?» on `steps.datum` of the first look-up, with its words, nothing overflowing and the
 *  screen captured as `steps.shot`. Nothing is saved. */
export async function stepsSaidAs(
  editor: Locator,
  steps: {
    reads: { operation: string; said: string }[];
    action: { operation: string; said: string };
    others?: { operation: string; said: string; shot: string }[];
    datum: { name: string; words: string };
    shot: string;
  },
): Promise<void> {
  const page = editor.page();
  for (const [index, read] of steps.reads.entries()) await lookUp(editor, `s${index + 1}`, read);
  const command = `s${steps.reads.length + 1}`;
  await editor.locator('[data-testid=flow-editor-add-command]').click();
  await editor.locator(`[data-testid=flow-step-action-${command}] input`).click();
  await expect(option(page, `flow-step-action-${command}`, steps.action.operation)).toHaveText(steps.action.said);
  for (const other of steps.others ?? []) {
    const offered = option(page, `flow-step-action-${command}`, other.operation);
    await expect(offered).toHaveText(other.said);
    await offered.scrollIntoViewIfNeeded();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    await capture(page, other.shot);
  }
  await option(page, `flow-step-action-${command}`, 'task.task.create').click();
  await editor.locator(`[data-testid=flow-step-param-${command}-title-insert]`).click();
  const datum = page.locator(`[data-testid="flow-picker-steps.s1.${steps.datum.name}"]`);
  await expect(datum).toContainText(steps.datum.words);
  await datum.scrollIntoViewIfNeeded();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  await capture(page, steps.shot);
}

/** The step `step` added to `editor`, which creates a task, with «Which data?» of its title open. */
export async function whichDataOfATask(editor: Locator, step: string): Promise<void> {
  await editor.locator('[data-testid=flow-editor-add-command]').click();
  await editor.locator(`[data-testid=flow-step-action-${step}] input`).click();
  await option(editor.page(), `flow-step-action-${step}`, 'task.task.create').click();
  await editor.locator(`[data-testid=flow-step-param-${step}-title-insert]`).click();
}

/** «Which data?» of the title of a task the automation creates when `event` happens (`happens`: the words of its kind
 *  of start in the page's language), open on the page. */
export async function whichDataOfATaskWhen(page: Page, happens: string, event: string): Promise<void> {
  const editor = shown(page);
  await editor.locator('[data-testid=flow-trigger-open]').click();
  await choose(page, 'flow-trigger-kind', happens);
  await editor.locator('[data-testid=flow-trigger-event] input').click();
  await page.locator(`[data-testid="flow-trigger-event-option-${event}"]`).click();
  await whichDataOfATask(editor, 's1');
}

/** Narrows the list `table` by picking `text` in its filter `filter`, behind the list's filters button. */
export async function filterList(page: Page, table: string, filter: string, text: string): Promise<void> {
  await shown(page).locator(`[data-testid="${table}-filters-toggle"]`).click();
  await choose(page, `${table}-filter-${filter}`, text);
  await shown(page).locator(`[data-testid="${table}-filters-apply"]`).click();
}

/** Confirms the dialog titled `title` with its main button. */
export async function confirmDialog(page: Page, title: string, beforeConfirm?: () => Promise<void>): Promise<void> {
  const dialog = page.locator('ion-modal.ep-form-modal').filter({ hasText: title });
  await expect(dialog.locator('.ep-form-modal__submit')).toBeInViewport();
  if (beforeConfirm) await beforeConfirm();
  await dialog.locator('.ep-form-modal__submit').click();
  await expect(dialog).toBeHidden();
}

export const idFromUrl = (page: Page): string => new URL(page.url()).pathname.split('/').at(-1)!;

/** The ready-made automation Appointments brings, and a version of it no app brings: built from an older one. */
export const RECIPE = 'appointment/customer_cancelled';
export const OLDER_RECIPE = '0'.repeat(64);

/** Deletes the automation of hub `a` built from `RECIPE`, with its runs: a business has one per recipe. */
export function deleteRecipeFlow(): void {
  const flows = `select id from flow_flow where recipe = '${RECIPE}'`;
  psql([`delete from flow_flowrun where flow_id in (${flows})`, `delete from flow_flow where id in (${flows})`].join('; '));
}

/** Deletes the automations of hub `a` whose name starts with `tag`, with their questions and their runs. */
export function deleteFlowsNamed(tag: string): void {
  const flows = `select id from flow_flow where name like '${tag}%'`;
  const theirs = ['flow_question', 'flow_flowrun'].map((table) => `delete from ${table} where flow_id in (${flows})`);
  psql([...theirs, `delete from flow_flow where id in (${flows})`].join('; '));
}

/** An automation that starts by hand, made through the API with `steps` and `grants`, switched on. */
export async function manualFlow(context: BrowserContext, name: string, steps: unknown[], grants: string[]): Promise<string> {
  const created = await api<{ id: string }>(context, A, 'POST', '/flow/flows', { name, trigger: { kind: 'manual' }, steps });
  expect(created.status, JSON.stringify(created.data)).toBe(201);
  const id = created.data.id;
  if (grants.length) expect((await api(context, A, 'POST', '/flow/flows/grant', { id, operations: grants })).status).toBe(200);
  expect((await api(context, A, 'POST', '/flow/flows/set_enabled', { id, enabled: true })).status).toBe(200);
  return id;
}

/** A new manual automation of `stage.name` that creates the task `title` but was granted nothing, open in its editor
 *  and run with «Run now»: the run stops for the missing permission. Its id. */
export async function runWithoutPermission(stage: { context: BrowserContext; page: Page; name: string }, title: string): Promise<string> {
  const step = { id: 's1', kind: 'command', operation: 'task.task.create', params: { title } };
  const flowId = await manualFlow(stage.context, stage.name, [step], []);
  await stage.page.goto(`${A}/flow/automations/${flowId}`);
  await shown(stage.page).locator('[data-testid=flow-editor-run]').click();
  await confirmDialog(stage.page, 'Run it now?');
  return flowId;
}

/** A manual automation made with `steps` (granted `grants`) and run by hand until it asks: its question waits in
 *  «Waiting for your answer». Its id. */
export async function askingFlow(context: BrowserContext, name: string, steps: unknown[], grants: string[] = []): Promise<string> {
  const id = await manualFlow(context, name, steps, grants);
  const ran = await api<{ status: string }>(context, A, 'POST', '/flow/flows/run', { id, input: {} });
  expect(ran.status, JSON.stringify(ran.data)).toBe(200);
  expect(ran.data.status).toBe('asking');
  return id;
}

/** The owner signed in on `path` of Automations at `viewport`, with a name for what the test creates
 *  (`<tag> <size> <stamp>`) and its stamp. */
export async function ownerOnAutomations(
  browser: Browser,
  viewport: { label: string; width: number; height: number },
  tag: string,
  path = '/flow/automations',
): Promise<{ context: BrowserContext; page: Page; name: string; stamp: string }> {
  const stamp = Date.now().toString(36);
  const { context, page } = await signedIn(browser, path, viewport);
  return { context, page, name: `${tag} ${viewport.label} ${stamp}`, stamp };
}

/** Runs `body` as the owner on Automations at `viewport`, with a name for what it creates (`<tag> <size> <stamp>`),
 *  and closes its context after, whatever happens. */
export async function onAutomations(
  browser: Browser,
  viewport: { label: string; width: number; height: number },
  tag: string,
  body: (stage: { context: BrowserContext; page: Page; name: string }) => Promise<void>,
): Promise<void> {
  const { context, page, name } = await ownerOnAutomations(browser, viewport, tag);
  try {
    await body({ context, page, name });
  } finally {
    await context.close();
  }
}

/** Python for a one-shot `manage.py shell` playing the worker's relay to flow (in `a`'s database: the e2e stack's worker relays nothing): the
 *  outbox event `FLOW_EVENT`, handed to flow's reaction as the relay does on every tick. What that reaction leaves
 *  for after its COMMIT (the call of FLOW-F27, the question to the assistant of FLOW-F38) goes to `base.outbound`'s
 *  threads, which would die with this process before making it: `OUTBOUND_AT_ONCE` makes it at once. */
export const RELAY = `${OUTBOUND_AT_ONCE}
import os
from django.db import transaction
from live.models import OutboxEvent
from base import relay
event = OutboxEvent.objects.get(pk=os.environ["FLOW_EVENT"])
with transaction.atomic():
    relay.deliver(os.environ.get("RELAY_APP", "flow"), event)
`;

/** The newest `flow.run.parked` of the automation `flowId` in the outbox: what the worker hands flow's reaction. */
export function parkedEvent(flowId: string): string {
  const event = psql(
    `select id from live_outboxevent where name = 'flow.run.parked' and payload->>'flow_id' = '${flowId}' order by created_at desc, id desc limit 1`,
  );
  expect(event, `flow.run.parked of ${flowId} in the outbox`).not.toBe('');
  return event;
}

/** The worker's part of a call (FLOW-F27): the newest `flow.run.parked` of the automation `flowId`, handed to
 *  flow's reaction as the outbox relay does on every tick (`RELAY`); the call goes out after that COMMIT, never
 *  from the request that parked it. */
export function workerCalls(flowId: string): void {
  execFileSync('uv', ['run', 'python', 'manage.py', 'shell', '--hub', 'a', '-c', RELAY], {
    cwd: HUB_DIR,
    encoding: 'utf8',
    env: { ...process.env, FLOW_EVENT: parkedEvent(flowId) },
  });
}

/** The first step of an automation that finds a sale charged here by its key (`<prefix>-<stamp>`, charged now): two
 *  of a product at 12.50, so the sale's total is 25.00 (`sale.sale.by_idempotency_key`). The product is named
 *  «E2E FlowSale …»: a charged sale keeps it. */
export async function findAChargedSale(context: BrowserContext, prefix: string): Promise<{ id: string; kind: 'query'; operation: string; params: Record<string, unknown> }> {
  const key = `${prefix}-${Date.now().toString(36)}`;
  const product = await api<{ sku: string }>(context, A, 'POST', '/inventory/products', { name: `E2E FlowSale ${key}`, sku: key.toUpperCase(), price: 1250, tax_category_key: 'product.generic' });
  expect(product.status, JSON.stringify(product.data)).toBe(201);
  const sale = await api(context, A, 'POST', '/sale/sales', { idempotency_key: key, lines: [{ product: product.data.sku, quantity: '2' }], payments: [{ method: 'card' }] });
  expect(sale.status, JSON.stringify(sale.data)).toBe(201);
  return { id: 's1', kind: 'query', operation: 'sale.sale.by_idempotency_key', params: { idempotency_key: key } };
}

/** On the editor of a saved automation: everything its steps need granted at once, then switched on and saved. */
export async function grantAllAndSwitchOn(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=flow-editor-tab-permissions]').click();
  await shown(page).locator('[data-testid=flow-perm-grantall]').click();
  await expect(toastSaying(page, 'Permissions updated.')).toBeVisible();
  await shown(page).locator('[data-testid=flow-editor-enabled]').click();
  await shown(page).locator('[data-testid=flow-editor-save]').click();
  await expect(shown(page).locator('[data-testid=flow-editor-notice]')).toHaveText('Saved.');
}

/** The new automation saved from its editor, then granted everything its steps need, switched on and saved: its id. */
export async function saveGrantAndSwitchOn(page: Page): Promise<string> {
  await shown(page).locator('[data-testid=flow-editor-save]').click();
  await page.waitForURL(/\/flow\/automations\/[0-9a-f-]+$/);
  const flowId = idFromUrl(page);
  await grantAllAndSwitchOn(page);
  return flowId;
}

/** «Run now» from the editor of an automation whose step asks the assistant, confirmed. */
export async function runNowAsksTheAssistant(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=flow-editor-run]').click();
  await confirmDialog(page, 'Run it now?');
  await expect(toastSaying(page, 'the agent is on it')).toBeVisible();
}

/** The run of the history that says `status`, opened. */
export async function openRun(page: Page, status: string): Promise<Locator> {
  const run = shown(page).locator('[data-testid^=flow-run-]').filter({ hasText: status }).first();
  await expect(run).toBeVisible();
  await run.locator('[data-testid^=flow-run-toggle-]').click();
  return run;
}

/** How a run reads in the History in one language: the state it ended in and its steps, one line each. */
export interface RunRead {
  language: string;
  status: string;
  steps: string[];
}

/** In each language of `reads`, the History of `flowId` opens the run in that state to those steps, in words and without
 *  sideways scroll, captured as `<key>-<language>-<label>`. */
export async function historyReads(stage: { context: BrowserContext; page: Page; key: string; label: string }, flowId: string, reads: readonly RunRead[]): Promise<void> {
  const { context, page, key, label } = stage;
  for (const { language, status, steps } of reads) {
    await context.addCookies([{ name: 'django_language', value: language, domain: new URL(A).hostname, path: '/' }]);
    await page.goto(`${A}/flow/automations/${flowId}?tab=history`);
    const ran = await openRun(page, status);
    await expect(ran.locator('[data-testid^=flow-run-steps-] li')).toHaveText(steps);
    await expectInWords(page, context);
    await noHorizontalScroll(page, label);
    await capture(page, `${key}-${language}-${label}`);
  }
}

/** The owner's yes to `question`, a card of «Waiting for your answer»: the automation carries on and the card leaves. */
export async function approve(page: Page, question: Locator): Promise<void> {
  await question.locator('[data-testid^=flow-question-yes-]').click();
  await expect(toastSaying(page, 'Approved: the automation carries on.')).toBeVisible();
  await expect(question).toHaveCount(0);
}

/** On Automations, the question of the automation `name` says `said` in «Waiting for your answer»: captured as `shot`
 *  (the session saved for the visual sweep), then answered no, which takes its card away. */
export async function questionSays(stage: { context: BrowserContext; page: Page; name: string }, said: string, shot: string): Promise<void> {
  const { context, page, name } = stage;
  await page.goto('/flow/automations');
  const card = shown(page).locator('[data-testid=flow-inbox] article').filter({ hasText: name });
  await expect(card.locator('[data-testid^=flow-question-title-]')).toHaveText(said);
  await card.scrollIntoViewIfNeeded();
  await settledCapture(page, shot);
  await saveSessionForTheSweep(context);

  await card.locator('[data-testid^=flow-question-reject-]').click();
  await expect(card).toHaveCount(0);
}

/** Fails if what the owner sees on Automations — the page shown and a dialog or a list open over it, their text and
 *  what their fields hold — shows an internal code instead of its words: the name of an operation or an event of this
 *  business's catalog, the path of a datum, the id of a step, a name in snake case or the values of a closed list (or a
 *  yes or a no) as they are kept (`internalCodesIn`, `internalCodesInValues`); or if a list open over it offers two
 *  entries that read the same (`saidTwice`). */
export async function expectInWords(page: Page, context: BrowserContext): Promise<void> {
  const catalog = await api<CatalogShape>(context, A, 'GET', '/flow/catalog');
  expect(catalog.status, JSON.stringify(catalog.data)).toBe(200);
  const names = catalogNames(catalog.data);
  const overlays = page.locator('ion-modal:not(.overlay-hidden), ion-popover:not(.overlay-hidden)');
  const texts = [await shown(page).innerText(), ...(await overlays.allInnerTexts())];
  const held = async (box: Locator): Promise<string[]> =>
    box.locator('input:visible, textarea:visible').evaluateAll((fields) => fields.map((field) => (field as HTMLInputElement).value));
  const values = [...(await held(shown(page))), ...(await held(overlays))];
  expect([...internalCodesIn(texts.join('\n'), names), ...internalCodesInValues(values, names)]).toEqual([]);
  const lists = await page
    .locator('ion-popover:not(.overlay-hidden)')
    .evaluateAll((popovers) => popovers.map((popover) => [...popover.querySelectorAll<HTMLElement>('[role=option], ion-radio')].map((entry) => entry.innerText)));
  expect(lists.flatMap(saidTwice), 'an open list offers two entries alike').toEqual([]);
}

/** The automation `id` open with the last event that starts it read: a business that is busy refuses that read, and the
 *  editor then offers no data of the event. */
export async function openedWithItsEvent(page: Page, id: string): Promise<void> {
  await expect(async () => {
    const sample = page.waitForResponse((answer) => answer.url().includes('/api/flow/events/sample'), { timeout: 20_000 });
    await openWhenFree(page, `${A}/flow/automations/${id}`);
    expect((await sample).status()).toBe(200);
  }).toPass({ timeout: 60_000 });
}

/** What «Try it» says of the step `step` of the automation on view, tried again while the business is busy. */
export async function triedStep(page: Page, step: string): Promise<Locator> {
  await shown(page).locator('[data-testid=flow-editor-test]').click();
  const said = shown(page).locator(`[data-testid=flow-test-step-${step}]`);
  const refused = shown(page).locator('[data-testid=flow-test-error]');
  await expect(async () => {
    await expect(said.or(refused)).toBeVisible();
    if (await refused.isVisible()) await shown(page).locator('[data-testid=flow-test-again]').click();
    await expect(said).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 60_000 });
  return said;
}
