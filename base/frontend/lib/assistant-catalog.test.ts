// The assistant of the browser where it learns the operations from the catalogue the server reads.
import type { AssistantPageTool } from '@erplora/ui/components';
import { ApiError, type LiveClient } from '@erplora/ui/sdk';
import type { SessionMe } from '@erplora/ui/shell';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { assistantPage } from '../__tests__/assistant-page';
import { OWNER } from '../__tests__/mount-base';
import { pageCall } from '../__tests__/page-call';
import { assistantBrowser } from './assistant-browser';

const ME: SessionMe = {
  ...OWNER,
  language: 'es',
  menu: [{ id: 'demo', label: 'Ejemplos', items: [{ path: '/demo/items', label: 'Artículos', icon: '' }] }],
  apps: [{ label: 'demo', state: 'on' }],
};
const INDEX = 'base: file(delete!)\ndemo: item(create!, list) [help]';
const TOLD = { operations: { 'demo.item.list': { kind: 'query' } }, notes: [], choose_from: [] };
const APPS = [{ id: 'demo', name: 'Ejemplos', summary: 'Artículos para probar.', state: 'on' }];
const APPS_ON = 'Apps on, by id — the name the person calls each one: what it is for\ndemo — Ejemplos: Artículos para probar.';

const call = vi.fn();
const client = { api: { call }, stream: { subscribe: () => Object.assign(() => undefined, { id: 's1' }) } } as unknown as LiveClient;
const types = { 'demo.d.ts': async () => "export interface Operations {\n  'demo.item.list': X;\n}\n" };
const byCatalog = () => assistantBrowser({ ...assistantPage(() => ME), catalog: true }, undefined, types);
const byTypes = () => assistantBrowser(assistantPage(() => ME), undefined, types);
const tool = (browser: ReturnType<typeof byTypes>, name: string) => browser.tools(client).find((one) => one.name === name) as AssistantPageTool;
const describing = (args: Record<string, unknown>) => tool(byCatalog(), 'hub_describe').run(args, new AbortController().signal, pageCall());

beforeEach(() => {
  call.mockReset();
});

describe('the assistant of the browser by the catalogue', () => {
  it('has the index the server tells, above the screens of the person and the names of the apps', async () => {
    call.mockImplementation(async (operation: string) => (operation === 'base.operation.index' ? { index: INDEX } : { apps: APPS }));
    const { index, operations } = await byCatalog().context(client);
    expect(index).toBe(`${INDEX}\n\nScreens:\n/demo/items — Artículos\n\n${APPS_ON}`);
    expect(call.mock.calls).toEqual([
      ['base.operation.index', {}],
      ['base.app.list', {}],
      ['base.operation.reach', {}],
    ]);
    expect(operations).toEqual((await byTypes().context(client)).operations);
  });

  it('does not start without the index: the error of the server is the one of the turn', async () => {
    const missing = new ApiError(503, 'base.operations_catalog_missing', 'run `manage.py collect_operations`');
    call.mockRejectedValue(missing);
    await expect(byCatalog().context(client)).rejects.toBe(missing);
  });

  it('describes with what the server tells of the operations named, or of the whole app', async () => {
    call.mockResolvedValue(TOLD);
    expect(await describing({ app: 'demo', operations: ['item.list'] })).toEqual(TOLD);
    expect(await describing({ app: 'demo' })).toEqual(TOLD);
    expect(call.mock.calls).toEqual([
      ['base.operation.describe', { app: 'demo', operations: ['item.list'] }],
      ['base.operation.describe', { app: 'demo', operations: [] }],
    ]);
  });

  it('is told that it reads contracts and not types, and nothing else changes', async () => {
    call.mockResolvedValue({ index: INDEX });
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-30T23:30:00Z') });
    const ours = (await byCatalog().context(client)).instructions.split('\n\n');
    const theirs = (await byTypes().context(client)).instructions.split('\n\n');
    vi.useRealTimers();
    const changed = ours.filter((paragraph, at) => paragraph !== theirs[at]);
    expect(changed).toHaveLength(1);
    expect(changed[0]).toMatch(/^`hub_describe` tells you what an app has: the contract of each operation.*JSON Schema/);
    expect(changed[0]).not.toContain('types');
    expect(tool(byCatalog(), 'hub_describe').description).toMatch(/JSON Schema/);
    expect(tool(byCatalog(), 'hub_describe').description).not.toMatch(/TypeScript/);
  });

  it('is told that the other operations of an app come with what each is for, to use the one that does it at once', async () => {
    call.mockResolvedValue({ index: INDEX });
    const { instructions } = await byCatalog().context(client);
    expect(instructions).toContain(
      '`hub_describe` tells you what an app has: the contract of each operation, with what it is for and the JSON Schema of what it takes and returns, what its other operations are for and the tasks they are used in.',
    );
    expect(tool(byCatalog(), 'hub_describe').description).toContain(
      'Its answer also lists in `choose_from` the other operations of the app with what each is for: when one of them does at once what would take several writes, use that one.',
    );
  });

  it('is told what the tasks of an app are and where the steps of one are read', () => {
    expect(tool(byCatalog(), 'hub_describe').description).toContain(
      'Its `tasks` are what people do with those operations, each with what it calls, in order: before a task with more than one write, or when you do not know how the app does it, read its steps with `base.help.get` and `{"app": "<app>", "flow": "<id>"}`; one marked `(no steps)` has none.',
    );
  });

  it('offers the same tools with the same arguments, besides the search of operations', () => {
    const offered = (browser: ReturnType<typeof byTypes>) => browser.tools(client).map(({ name, parameters }) => ({ name, parameters }));
    expect(offered(byCatalog()).filter(({ name }) => name !== 'hub_find')).toEqual(offered(byTypes()));
    expect(tool(byCatalog(), 'hub_write').description).toBe(tool(byTypes(), 'hub_write').description);
  });
});

describe('the assistant of the browser by its types', () => {
  it('asks the server for nothing of the catalogue, only the names of the apps and what the role reaches', async () => {
    call.mockResolvedValue({ apps: APPS });
    const { index } = await byTypes().context(client);
    expect(index).toMatch(/^demo: item\(/m);
    expect(index.endsWith(`\n\nScreens:\n/demo/items — Artículos\n\n${APPS_ON}`)).toBe(true);
    expect(await tool(byTypes(), 'hub_describe').run({ app: 'demo' }, new AbortController().signal, pageCall())).toContain('demo.item.list');
    expect(call.mock.calls).toEqual([
      ['base.app.list', {}],
      ['base.operation.reach', {}],
    ]);
  });
});
