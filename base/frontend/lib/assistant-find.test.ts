// The search of operations the assistant of the browser asks the server for.
import type { AssistantPageTool } from '@erplora/ui/components';
import type { LiveClient } from '@erplora/ui/sdk';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { assistantPage } from '../__tests__/assistant-page';
import { pageCall } from '../__tests__/page-call';
import { assistantBrowser } from './assistant-browser';
import { findTool } from './assistant-find';

const FOUND = { operations: { 'demo.item.create': { kind: 'command' } }, tasks: ['DEMO-F02 Add an item: demo.item.create'], choose_from: [] };

const call = vi.fn();
const client = { api: { call } } as unknown as LiveClient;
const run = (args: Record<string, unknown>) => findTool(client).run(args, new AbortController().signal, pageCall());

beforeEach(() => {
  call.mockReset();
});

describe('hub_find', () => {
  it('asks the server with the words in English and in Spanish and gives the model what it found', async () => {
    call.mockResolvedValue(FOUND);
    expect(await run({ english: 'add item', spanish: 'añadir artículo' })).toEqual(FOUND);
    expect(call.mock.calls).toEqual([['base.operation.find', { english: 'add item', spanish: 'añadir artículo' }]]);
  });

  it('says that it found nothing, to search again in other words', async () => {
    call.mockResolvedValue({ operations: {}, tasks: [], choose_from: [] });
    expect(await run({ english: 'xylograph', spanish: 'xilógrafo' })).toMatchObject({
      note: expect.stringMatching(/^Nothing matches those words.*Search again with other words/),
    });
  });

  it('asks the model for the words of both languages', () => {
    expect(findTool(client).parameters).toMatchObject({
      properties: { english: { type: 'string', maxLength: 200 }, spanish: { type: 'string', maxLength: 200 } },
      required: ['english', 'spanish'],
    });
  });

  it('goes after the tools of the API where the operations come from the catalogue, and is not there where they do not', () => {
    const named = (catalog: boolean) =>
      assistantBrowser({ ...assistantPage(() => undefined), catalog }, undefined, {})
        .tools(client)
        .map(({ name }: AssistantPageTool) => name);
    expect(named(true)).toEqual(['hub_describe', 'hub_read', 'hub_write', 'hub_find', 'screen_read', 'screen_fill']);
    expect(named(false)).not.toContain('hub_find');
  });
});
