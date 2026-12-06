import type { AssistantPageTool } from '@erplora/ui/components';
import { defineComponent, toValue } from 'vue';
import { describe, expect, it, vi } from 'vitest';

import { flush, mountReports } from '../__tests__/mount-reports';
import { block } from '../__tests__/fixtures';
import { useNotebookTools } from './useNotebookTools';

const caught = vi.hoisted(() => ({ source: [] as unknown, tools: [] as readonly AssistantPageTool[] }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  useAssistantPageTools: (tools: unknown) => {
    caught.source = tools;
  },
}));

const TOOLS = {
  tools: [
    { name: 'run_block', description: 'Run', parameters: { type: 'object' } },
    { name: 'cannot_answer', description: 'Cannot', parameters: { type: 'object' } },
  ],
};

async function setup(canManage = true) {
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
  caught.tools = toValue(caught.source as never) as readonly AssistantPageTool[];
  return { ...m, calls };
}

describe('useNotebookTools', () => {
  it('offers the server tools and answers run_block with its told', async () => {
    const m = await setup();
    expect(caught.tools.map((tool) => tool.name)).toEqual(['run_block', 'cannot_answer']);
    const answer = { ...block(), told: '{"ok":true}' };
    m.answerBy({ '/api/reports/blocks/run': [200, answer] });
    const args = { request: 'Sales', sources: [{ key: 'sales', params: {} }] };
    const heard = await caught.tools[0].run(args, new AbortController().signal);
    expect(heard).toBe('{"ok":true}');
    expect(m.sent().find((call) => call.path === '/api/reports/blocks/run')?.body).toEqual({ ...args, report_id: 'r1' });
    expect(m.calls.blocks).toEqual([answer]);
  });

  it('asks for a change of the chosen block in words: the Hub has its code, the page never does', async () => {
    const m = await setup();
    const host = m.wrapper.vm as unknown as { tools: { setTarget: (id: string | null) => void } };
    host.tools.setTarget('b1');
    caught.tools = toValue(caught.source as never) as readonly AssistantPageTool[];
    expect(caught.tools[0].description).toContain('The person is changing block b1');
    m.answerBy({ '/api/reports/blocks/run': [200, { ...block(), told: 'changed' }] });
    expect(await caught.tools[0].run({ request: 'By week', sources: [] }, new AbortController().signal)).toBe('changed');
    expect(m.sent().at(-1)?.body).toEqual({ request: 'By week', sources: [], report_id: 'r1', block_id: 'b1' });
  });

  it('tells the notebook what cannot be answered without creating a block', async () => {
    const m = await setup();
    const heard = await caught.tools[1].run({ request: 'Weather tomorrow' }, new AbortController().signal);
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
