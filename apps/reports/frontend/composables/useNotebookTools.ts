import { type AssistantPageTool, type PageCall, useAssistantPageTools } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { toastError } from '@erplora/ui/shell';
import { computed, onMounted, shallowRef } from 'vue';

import { useT } from '../../../../base/frontend/lib/translate';
import { actionFailed } from '../lib/action-failed';
import type { BlockRunIn, BlockRunOut, ToolOut } from '../../../../frontend/generated/operation-types/reports';

interface Options {
  reportId: () => string;
  canManage: () => boolean;
  onBlock: (block: BlockRunOut) => void;
  onCannot: (request: string) => void;
}

const changing = (id: string) => `\nThe person is changing block ${id}: call run_block with its block_id and the request with the change.`;

/** The server's tools as the page offers them, each answered by its own `answers`; run_block says the block changed. */
function offer(specs: readonly ToolOut[], target: string | null, answers: Record<string, AssistantPageTool['run']>): AssistantPageTool[] {
  return specs.map((spec) => ({
    ...spec,
    description: target && spec.name === 'run_block' ? spec.description + changing(target) : spec.description,
    run: answers[spec.name] ?? answers.cannot_answer,
  }));
}

export function useNotebookTools(options: Options) {
  const client = useLiveClient();
  const t = useT();
  const specs = shallowRef<ToolOut[]>([]);
  /** The notebook's own request running: the block it changes, `null` for a new one; `undefined` when none runs. */
  const asking = shallowRef<string | null | undefined>(undefined);
  /** The block whose calculation the assistant asked of the Hub: `null` for a new one; `undefined` while none runs. */
  const computing = shallowRef<string | null | undefined>(undefined);

  async function load(): Promise<void> {
    if (!options.canManage()) return;
    try {
      specs.value = (await client.api.call('reports.tool.list', { report_id: options.reportId() })).tools;
    } catch (failure) {
      specs.value = [];
      toastError(actionFailed(t, failure));
    }
  }

  // The chat's call goes with the block: its calculation on the Hub then counts in the message the chat already spent.
  async function run(args: Record<string, unknown>, signal: AbortSignal, call: PageCall): Promise<string> {
    if (signal.aborted) return 'Stopped.';
    const input = {
      ...args,
      report_id: options.reportId(),
      block_id: args.block_id ?? asking.value ?? undefined,
      for_call: call.continuation ? { continuation: call.continuation, call_id: call.call_id } : undefined,
    } as unknown as BlockRunIn;
    computing.value = input.block_id ?? null;
    try {
      const answer = await client.api.call('reports.block.run', input);
      if (!signal.aborted) options.onBlock(answer);
      return answer.told;
    } finally {
      computing.value = undefined;
    }
  }

  function cannot(args: Record<string, unknown>): string {
    options.onCannot(String(args.request ?? ''));
    return 'The notebook says that no available business data can answer this and offers its suggested questions.';
  }

  const answers = { run_block: run, cannot_answer: cannot };
  const tools = computed(() => offer(specs.value, asking.value ?? null, answers));
  // Only a request made in the notebook brings its tools, and the Hub offers them alone: the chat elsewhere keeps its own.
  useAssistantPageTools(() => (options.canManage() && asking.value !== undefined ? tools.value : []));
  onMounted(load);

  return {
    tools,
    computing,
    offer: (id: string | null) => (asking.value = id),
    withdraw: () => (asking.value = undefined),
    reload: load,
  };
}
