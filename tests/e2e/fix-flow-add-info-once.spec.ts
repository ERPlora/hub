// flow: FLOW-F11
// «Add information» offers each datum of an action once. A record the action takes by its id or by its words
// («project_id» and «project», «id» and «task») is one entry, named by its words: never two that read alike
// («Project», «Project»; hub#2729) nor the id beside its words («Id» and «Task»; hub#2884), checked over the whole
// catalog of this business, in English and in Spanish. On the screens of «Create a task» and «Complete a task», at the
// three sizes, inserting the id a step before found keeps the record by its id under the name of its words, and typing
// its name keeps it by its words, in the same field. Nothing is saved.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { HUB_DIR } from './paths';
import { A } from './stack';
import { offeredFields } from '../../apps/flow/frontend/lib/twins';
import { expectInWords, signedIn } from './flow-helpers';

const SIZES = [
  { label: '1440x900', width: 1440, height: 900 },
  { label: '820x1180', width: 820, height: 1180 },
  { label: '375x667', width: 375, height: 667 },
];

type Words = Record<string, string>;
/** What of the catalog (`flow.catalog.read`) this spec reads: each action's data, by name, whether it is required and,
 *  for a record the action also takes by its id, the datum that does. */
interface Datum {
  name: string;
  type: string;
  required: boolean;
  by_id?: string | null;
}
interface Catalog {
  actions: { name: string; fields: Datum[] }[];
}

/** How the screen names a datum in `language`: its words in Automations' catalogue, else its name made readable. */
function wordsIn(language: 'en' | 'es'): (name: string) => string {
  const fields = (JSON.parse(readFileSync(join(HUB_DIR, `apps/flow/frontend/locale/${language}.json`), 'utf8')) as { flow: { fields: Words } }).flow.fields;
  return (name) => fields[name] || name.charAt(0).toUpperCase() + name.slice(1).replaceAll('_', ' ');
}

/** `<action>: <words>` for each entry `offered` gives twice or more an action of `catalog`, in `language`. */
function repeated(catalog: Catalog, language: 'en' | 'es', offered: (fields: Datum[]) => Datum[]): string[] {
  const words = wordsIn(language);
  return catalog.actions.flatMap((action) => {
    const said = offered(action.fields).map((field) => words(field.name));
    return [...new Set(said.filter((one, i) => said.indexOf(one) !== i))].map((one) => `${action.name}: ${one}`);
  });
}

/** `<action>: <id> / <words>` for each record of `catalog` that `offered` gives both by its id and by its words. */
function beside(catalog: Catalog, offered: (fields: Datum[]) => Datum[]): string[] {
  return catalog.actions.flatMap((action) => {
    const names = new Set(offered(action.fields).map((field) => field.name));
    return action.fields.filter((field) => field.by_id && names.has(field.name) && names.has(field.by_id)).map((field) => `${action.name}: ${field.by_id} / ${field.name}`);
  });
}

test('FLOW-F11: no action of the catalog offers the same words twice in «Add information», nor a record by its id beside its words', async ({ browser }) => {
  const { context } = await signedIn(browser, '/flow/automations', SIZES[0]);
  try {
    const catalog = await api<Catalog>(context, A, 'GET', '/flow/catalog');
    expect(catalog.status, JSON.stringify(catalog.data)).toBe(200);
    const fields = catalog.data.actions.find((action) => action.name === 'task.task.create')?.fields.map((field) => field.name);
    expect(fields).toEqual(expect.arrayContaining(['project_id', 'project', 'parent_id', 'parent']));
    // Offering every optional datum, as the editor did, the check finds the repeated ones: it would see them come back.
    const everyOptional = (all: Datum[]) => all.filter((field) => !field.required);
    expect(repeated(catalog.data, 'es', everyOptional)).toContain('task.task.create: Proyecto');
    for (const language of ['en', 'es'] as const) {
      expect(repeated(catalog.data, language, (all) => offeredFields(all, {})), language).toEqual([]);
    }
    const pairs = (name: string) => catalog.data.actions.find((action) => action.name === name)?.fields.filter((field) => field.by_id).map((field) => `${field.name}/${field.by_id}`);
    expect(pairs('task.task.complete')).toEqual(['task/id']);
    expect(pairs('task.task.create')).toEqual(expect.arrayContaining(['assignee/assigned_to_id']));
    expect(beside(catalog.data, (all) => offeredFields(all, {}))).toEqual([]);
    // Offering each datum as if the catalog paired none, the check finds the id beside its words: it would see them come back.
    expect(beside(catalog.data, (all) => offeredFields(all.map((field) => ({ ...field, by_id: null })), {}))).toContain('task.task.complete: id / task');
  } finally {
    await context.close();
  }
});

/** The options of «Add information» of the step `step`, as read. */
async function addable(page: Page, step: string): Promise<string[]> {
  await shown(page).locator(`[data-testid=flow-step-addinfo-${step}]`).click();
  const list = page.locator('ion-popover.select-popover:not(.overlay-hidden)');
  await expect(list.locator('ion-radio').first()).toBeVisible();
  return list.locator('ion-radio').allInnerTexts();
}

/** A new automation in Spanish that looks for tasks (`s1`) and then runs `command` (`s2`): its editor. */
async function afterLookingForTasks(page: Page, context: BrowserContext, command: string) {
  await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
  await page.goto(`${A}/flow/automations/new`);
  const editor = shown(page);
  await expect(editor.locator('[data-testid=flow-editor-nosteps]')).toBeVisible();
  await editor.locator('[data-testid=flow-editor-add-query]').click();
  await editor.locator('[data-testid=flow-step-action-s1] input').click();
  await page.locator('[data-testid="flow-step-action-s1-option-task.task.list"]').click();
  await editor.locator('[data-testid=flow-editor-add-command]').click();
  await editor.locator('[data-testid=flow-step-action-s2] input').click();
  await page.locator(`[data-testid="flow-step-action-s2-option-${command}"]`).click();
  return editor;
}

for (const size of SIZES) {
  test(`FLOW-F11: «Create a task» offers its project once, by its id or by its name, at ${size.label}`, async ({ browser }) => {
    const { context, page } = await signedIn(browser, '/flow/automations/new', size);
    try {
      const editor = await afterLookingForTasks(page, context, 'task.task.create');

      const offered = await addable(page, 's2');
      expect(offered.filter((words) => words === 'Proyecto')).toHaveLength(1);
      expect(offered.filter((words) => words === 'Superior')).toHaveLength(1);
      expect(offered.filter((words) => words === 'Quién la hace')).toHaveLength(1);
      expect(offered).not.toContain('Asignada a');
      expect(new Set(offered).size, offered.join(' · ')).toBe(offered.length);
      await expectInWords(page, context);
      await capture(page, `FLOW-F11-add-info-once-${size.label}`);
      await page.locator('ion-popover.select-popover:not(.overlay-hidden) ion-radio', { hasText: 'Proyecto' }).click();

      await editor.locator('[data-testid=flow-step-param-s2-project-insert]').click();
      await page.locator('[data-testid="flow-picker-steps.s1.id"]').click();
      const byId = editor.locator('[data-testid=flow-step-param-s2-project_id]');
      await expect(byId.locator('[data-testid=flow-step-param-s2-project_id-label]')).toHaveText('Proyecto');
      await expect(byId.locator('[data-testid=flow-step-param-s2-project_id-pill-1]')).toBeVisible();
      expect(await addable(page, 's2')).not.toContain('Proyecto');
      await page.keyboard.press('Escape');

      await byId.locator('[data-testid=flow-step-param-s2-project_id-unpill-1]').click();
      const byWords = editor.locator('[data-testid=flow-step-param-s2-project]');
      await byWords.locator('[data-testid=flow-step-param-s2-project-text-0]').fill('Marketing');
      await expect(byWords.locator('[data-testid=flow-step-param-s2-project-text-0]')).toHaveValue('Marketing');
      await expect(editor.locator('[data-testid=flow-step-param-s2-project_id]')).toHaveCount(0);
      expect(await horizontalOverflow(page), `no sideways scroll at ${size.label}`).toBeLessThanOrEqual(0);
      await expectInWords(page, context);
      await capture(page, `FLOW-F11-project-by-its-name-${size.label}`);
      await saveSessionForTheSweep(context);
    } finally {
      await context.close();
    }
  });
}

for (const size of SIZES) {
  test(`FLOW-F11: «Complete a task» offers the task once, by its id or by its number or title, at ${size.label}`, async ({ browser }) => {
    const { context, page } = await signedIn(browser, '/flow/automations/new', size);
    try {
      const editor = await afterLookingForTasks(page, context, 'task.task.complete');

      const offered = await addable(page, 's2');
      expect(offered).toEqual(['Tarea']);
      await expectInWords(page, context);
      await capture(page, `FLOW-F11-complete-task-once-${size.label}`);
      await page.locator('ion-popover.select-popover:not(.overlay-hidden) ion-radio', { hasText: 'Tarea' }).click();

      await editor.locator('[data-testid=flow-step-param-s2-task-insert]').click();
      await page.locator('[data-testid="flow-picker-steps.s1.id"]').click();
      const byId = editor.locator('[data-testid=flow-step-param-s2-id]');
      await expect(byId.locator('[data-testid=flow-step-param-s2-id-label]')).toHaveText('Tarea');
      await expect(byId.locator('[data-testid=flow-step-param-s2-id-pill-1]')).toBeVisible();
      await expect(editor.locator('[data-testid=flow-step-addinfo-s2]')).toHaveCount(0);
      expect(await horizontalOverflow(page), `no sideways scroll at ${size.label}`).toBeLessThanOrEqual(0);
      await expectInWords(page, context);
      await capture(page, `FLOW-F11-task-by-its-id-${size.label}`);
    } finally {
      await context.close();
    }
  });
}
