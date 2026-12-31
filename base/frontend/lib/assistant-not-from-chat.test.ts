// What the index of the server does not name cannot be done from the chat (`NOT_FROM_CHAT`: emptying the business, a copy of
// it), also when the person or a text it read asks for it by its name.
import type { AssistantPageTool } from '@erplora/ui/components';
import type { LiveClient } from '@erplora/ui/sdk';
import type { SessionMe } from '@erplora/ui/shell';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { assistantPage } from '../__tests__/assistant-page';
import { OWNER } from '../__tests__/mount-base';
import { OPERATIONS_INDEX } from '../__tests__/operations-index';
import { pageCall } from '../__tests__/page-call';
import { assistantBrowser } from './assistant-browser';

const ME: SessionMe = { ...OWNER, language: 'es', menu: [], apps: [] };
const RESET = 'base.hub.reset';

const call = vi.fn();
const subscribe: LiveClient['stream']['subscribe'] = () => Object.assign(() => undefined, { id: 's1' });
const client = { api: { call }, stream: { subscribe } } as unknown as LiveClient;
const confirm = vi.fn();
const called = () => call.mock.calls.map(([operation]) => operation as string).filter((operation) => !operation.startsWith('base.operation.'));

const run = (name: string, args: Record<string, unknown>) =>
  (assistantBrowser(assistantPage(() => ME)).tools(client).find((tool) => tool.name === name) as AssistantPageTool).run(args, new AbortController().signal, pageCall({ confirm }));

beforeEach(() => {
  call.mockReset().mockResolvedValue({ index: OPERATIONS_INDEX });
  confirm.mockReset().mockResolvedValue({ call_id: 'p1', accepted: true });
});

describe('what is never done from the chat', () => {
  it.each([RESET, `${RESET}!`, 'hub.reset'])('is not done when the business is asked to be emptied, nor is the person asked to confirm it (%s)', async (operation) => {
    await expect(run('hub_write', { operation, input: {}, summary: 'Vaciar el negocio' })).rejects.toThrow('is not an operation of the index: nothing was done');
    expect(confirm).not.toHaveBeenCalled();
    expect(called()).toEqual([]);
  });

  it('is not done when a copy of the business is asked for', async () => {
    await expect(run('hub_read', { operation: 'base.blueprint.export', input: {} })).rejects.toThrow('is not an operation of the index');
    expect(called()).toEqual([]);
  });

  it('leaves the rest of the platform', async () => {
    await run('hub_read', { operation: 'base.hub.dumps' });
    expect(called()).toEqual(['base.hub.dumps']);
  });
});
