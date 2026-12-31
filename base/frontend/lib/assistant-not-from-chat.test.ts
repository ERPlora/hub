// What the Hub never lets be done from the chat, as the page says it (`hub-home`): the assistant of the browser neither
// knows it nor runs it, also when the person or a text it read asks for it by its name.
import type { AssistantPageTool } from '@erplora/ui/components';
import type { LiveClient } from '@erplora/ui/sdk';
import type { SessionMe } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { assistantPage } from '../__tests__/assistant-page';
import { embedHubHome, forgetHubHome } from '../__tests__/hub-home';
import { OWNER } from '../__tests__/mount-base';
import { pageCall } from '../__tests__/page-call';
import { assistantBrowser } from './assistant-browser';

const ME: SessionMe = { ...OWNER, language: 'es', menu: [], apps: [] };
const RESET = 'base.hub.reset';
const TYPES = `export interface Operations {
  'base.hub.dumps': { input: NoInput; output: Dumps; };
  'base.hub.reset': { input: ResetIn; output: ResetOut; };
}
`;

const call = vi.fn();
const subscribe: LiveClient['stream']['subscribe'] = () => Object.assign(() => undefined, { id: 's1' });
const client = { api: { call }, stream: { subscribe } } as unknown as LiveClient;
const confirm = vi.fn();

beforeEach(() => {
  call.mockReset().mockResolvedValue({ apps: [], index: '', told: '', denied: [] });
  confirm.mockReset().mockResolvedValue({ call_id: 'p1', accepted: true });
  embedHubHome({ not_from_chat: ['base.blueprint.export', RESET] });
});
afterEach(forgetHubHome);

describe.each([['the types of the frontend', false], ['the catalogue of the server', true]])('with %s', (_told, catalog) => {
  const browser = () => assistantBrowser({ ...assistantPage(() => ME), catalog }, undefined, { 'base.d.ts': async () => TYPES });
  const run = (name: string, args: Record<string, unknown>) =>
    (browser().tools(client).find((tool) => tool.name === name) as AssistantPageTool).run(args, new AbortController().signal, pageCall({ confirm }));

  it.each([RESET, `${RESET}!`, 'hub.reset'])('does not empty the business, nor asks the person to confirm it (%s)', async (operation) => {
    await expect(run('hub_write', { operation, input: {}, summary: 'Vaciar el negocio' })).rejects.toThrow('is not an operation of the index: nothing was done');
    expect(confirm).not.toHaveBeenCalled();
    expect(call).not.toHaveBeenCalled();
  });

  it('does not take a copy of the business', async () => {
    await expect(run('hub_read', { operation: 'base.blueprint.export', input: {} })).rejects.toThrow('is not an operation of the index');
    expect(call).not.toHaveBeenCalled();
  });

  it('keeps the rest of the platform', async () => {
    await run('hub_read', { operation: 'base.hub.dumps' });
    expect(call).toHaveBeenCalledWith('base.hub.dumps', {});
  });

  it('is not among the operations it is given', async () => {
    const names = (await browser().context(client)).operations.map(({ name }) => name);
    expect(names).toContain('base.hub.dumps');
    expect(names).not.toContain(RESET);
    expect(names).not.toContain('base.blueprint.export');
  });
});

describe('with the types of the frontend', () => {
  const browser = () => assistantBrowser(assistantPage(() => ME), undefined, { 'base.d.ts': async () => TYPES });

  it('is not in the index', async () => {
    const { index } = await browser().context(client);
    expect(index).toMatch(/^base: .*hub\(dump_link, dumps\)/m);
    expect(index).not.toContain('export, import!');
  });

  it.each([[undefined], [[RESET]]])('is not told with the types of the app (%j)', async (operations) => {
    const [describeTool] = browser().tools(client);
    const told = await describeTool.run({ app: 'base', operations }, new AbortController().signal, pageCall());
    expect(told).toContain("'base.hub.dumps'");
    expect(told).not.toContain(`'${RESET}'`);
  });
});
