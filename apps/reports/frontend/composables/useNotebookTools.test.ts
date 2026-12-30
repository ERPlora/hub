import type { AssistantPageTool } from '@erplora/ui/components';
import { defineComponent, toValue } from 'vue';
import { describe, expect, it, vi } from 'vitest';

import { flush, mountReports } from '../__tests__/mount-reports';
import { block } from '../__tests__/fixtures';
import { pageCall } from '../../../../base/frontend/__tests__/page-call';
import { useNotebookTools } from './useNotebookTools';

const caught = vi.hoisted(() => ({ source: [] as unknown, tools: [] as readonly AssistantPageTool[] }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  useAssistantPageTools: (tools: unknown) => {
    caught.source = tools;
  },
}));

/** A call of a round that brought no continuation: nothing to hand over. */
const PLAIN_CALL = pageCall({ call_id: 'c1', continuation: null });

const TOOLS = {
  tools: [
    { name: 'run_block', description: 'Run', parameters: { type: 'object' } },
    { name: 'cannot_answer', description: 'Cannot', parameters: { type: 'object' } },
  ],
};

type Host = { tools: { offer: (id: string | null) => void; withdraw: () => void; computing: { value: string | null | undefined } } };

const offeredNow = () => toValue(caught.source as never) as readonly AssistantPageTool[];

/** The notebook's tools mounted; `asking` is a request of the notebook in flight, for a new block. */
async function setup(canManage = true, asking = true) {
  const calls = { blocks: [] as unknown[], cannot: [] as string[] };
  const Host = defineComponent({
    setup: () => {
      const tools = useNotebookTools({
        reportId: () => 'r1',
        canManage: () => canManage,
        onBlock: (value) => calls.blocks.push(value),
        onCannot: (value) => calls.cannot.push(value),
      });
      return { tools };
    },
    template: '<div />',
  });
  const m = await mountReports(Host, { answers: { '/api/reports/tools': [200, TOOLS] } });
  await flush();
  const host = m.wrapper.vm as unknown as Host;
  if (asking) host.tools.offer(null);
  caught.tools = offeredNow();
  return { ...m, calls, host };
}

describe('useNotebookTools', () => {
  it('offers the server tools and answers run_block with its told', async () => {
    const m = await setup();
    expect(caught.tools.map((tool) => tool.name)).toEqual(['run_block', 'cannot_answer']);
    const answer = { ...block(), told: '{"ok":true}' };
    m.answerBy({ '/api/reports/blocks/run': [200, answer] });
    const args = { request: 'Sales', sources: [{ key: 'sales', params: {} }] };
    const heard = await caught.tools[0].run(args, new AbortController().signal, PLAIN_CALL);
    expect(heard).toBe('{"ok":true}');
    expect(m.sent().find((call) => call.path === '/api/reports/blocks/run')?.body).toEqual({ ...args, report_id: 'r1' });
    expect(m.calls.blocks).toEqual([answer]);
  });

  it('says which block it is calculating, a new one or the one changed, only from when its calculation starts until it ends', async () => {
    const m = await setup();
    expect(m.host.tools.computing.value).toBeUndefined();
    let answer = () => {};
    m.answerBy({
      '/api/reports/blocks/run': async () => {
        await new Promise<void>((resolve) => (answer = resolve));
        return Response.json(block('b2'));
      },
    });
    const args = { request: 'Sales', sources: [] };
    const calculating = caught.tools[0].run(args, new AbortController().signal, PLAIN_CALL);
    await flush();
    expect(m.host.tools.computing.value).toBeNull();
    answer();
    await calculating;
    expect(m.host.tools.computing.value).toBeUndefined();

    m.host.tools.offer('b1');
    caught.tools = offeredNow();
    const changing = caught.tools[0].run({ ...args, block_id: 'b1' }, new AbortController().signal, PLAIN_CALL);
    await flush();
    expect(m.host.tools.computing.value).toBe('b1');
    answer();
    await changing;
    expect(m.host.tools.computing.value).toBeUndefined();
  });

  it('calculates nothing any more when its calculation fails', async () => {
    const m = await setup();
    m.answerBy({ '/api/reports/blocks/run': [500, { error: { code: 'reports.failed', message: 'It did not run.' } }] });
    await expect(caught.tools[0].run({ request: 'Sales', sources: [] }, new AbortController().signal, PLAIN_CALL)).rejects.toThrow();
    expect(m.host.tools.computing.value).toBeUndefined();
  });

  it('offers its tools only while a request of the notebook runs, so the chat elsewhere keeps the Hub’s own', async () => {
    const m = await setup(true, false);
    expect(caught.tools).toEqual([]);
    m.host.tools.offer(null);
    expect(offeredNow().map((tool) => tool.name)).toEqual(['run_block', 'cannot_answer']);
    m.host.tools.withdraw();
    expect(offeredNow()).toEqual([]);
  });

  it('asks for a change of the chosen block in words: the Hub has its code, the page never does', async () => {
    const m = await setup();
    m.host.tools.offer('b1');
    caught.tools = offeredNow();
    expect(caught.tools[0].description).toContain('The person is changing block b1');
    m.answerBy({ '/api/reports/blocks/run': [200, { ...block(), told: 'changed' }] });
    expect(await caught.tools[0].run({ request: 'By week', sources: [] }, new AbortController().signal, PLAIN_CALL)).toBe('changed');
    expect(m.sent().at(-1)?.body).toEqual({ request: 'By week', sources: [], report_id: 'r1', block_id: 'b1' });
  });

  it("hands the chat's call over with the block, so its calculation counts in the message the chat spent", async () => {
    const m = await setup();
    m.answerBy({ '/api/reports/blocks/run': [200, { ...block(), told: 'ok' }] });
    const args = { request: 'Sales', sources: [] };
    await caught.tools[0].run(args, new AbortController().signal, pageCall({ call_id: 'call_7', continuation: 'chat-pass' }));
    expect(m.sent().at(-1)?.body).toEqual({ ...args, report_id: 'r1', for_call: { continuation: 'chat-pass', call_id: 'call_7' } });
  });

  it('tells the notebook what cannot be answered without creating a block', async () => {
    const m = await setup();
    const heard = await caught.tools[1].run({ request: 'Weather tomorrow' }, new AbortController().signal, PLAIN_CALL);
    expect(typeof heard).toBe('string');
    expect(m.calls).toEqual({ blocks: [], cannot: ['Weather tomorrow'] });
    expect(m.sent().filter((call) => call.path === '/api/reports/blocks/run')).toEqual([]);
  });

  it('offers nothing without manage permission', async () => {
    const m = await setup(false);
    expect(caught.tools).toEqual([]);
    expect(m.sent().filter((call) => call.path === '/api/reports/tools')).toEqual([]);
  });
});
