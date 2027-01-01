// The assistant of the browser learns the operations from the catalogue the server reads.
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
const byCatalog = () => assistantBrowser(assistantPage(() => ME));
const tool = (browser: ReturnType<typeof byCatalog>, name: string) => browser.tools(client).find((one) => one.name === name) as AssistantPageTool;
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
    expect(operations).toEqual([
      { name: 'base.file.delete', kind: 'command', risk: null },
      { name: 'demo.item.create', kind: 'command', risk: null },
      { name: 'demo.item.list', kind: 'query', risk: null },
    ]);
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

  it('reads the index again with each message, and only then', async () => {
    call.mockImplementation(async (operation: string) => (operation === 'base.operation.index' ? { index: INDEX } : {}));
    const assistant = byCatalog();
    const reading = () => tool(assistant, 'hub_read').run({ operation: 'item.list' }, new AbortController().signal, pageCall());
    const asked = () => call.mock.calls.filter(([operation]) => operation === 'base.operation.index').length;
    await assistant.context(client);
    await reading();
    await reading();
    expect(asked()).toBe(1);
    await assistant.context(client);
    expect(asked()).toBe(2);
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

  it('offers the search of operations beside describing, reading and writing', () => {
    expect(byCatalog().tools(client).map(({ name }) => name)).toEqual(expect.arrayContaining(['hub_describe', 'hub_read', 'hub_write', 'hub_find']));
  });
});
