import { type AssistantPageTool, useAssistantPageTools } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { toastError } from '@erplora/ui/shell';
import { computed, onMounted, shallowRef } from 'vue';

import { useT } from '../../../../base/frontend/lib/translate';
import type { BlockRunIn, BlockRunOut, ToolOut } from '../operations';

interface Options {
  reportId: () => string;
  canManage: () => boolean;
  onBlock: (block: BlockRunOut) => void;
  onCannot: (request: string) => void;
}

export function useNotebookTools(options: Options) {
  const client = useLiveClient();
  const t = useT();
  const specs = shallowRef<ToolOut[]>([]);
  const target = shallowRef<string | null>(null);

  async function load(): Promise<void> {
    if (!options.canManage()) return;
    try {
      specs.value = (await client.api.call('reports.tool.list', { report_id: options.reportId() })).tools;
    } catch (failure) {
      specs.value = [];
      toastError(t('reports.actionFailed', { reason: failure instanceof Error ? failure.message : String(failure) }));
    }
  }

  async function run(args: Record<string, unknown>, signal: AbortSignal): Promise<string> {
    if (signal.aborted) return 'Stopped.';
    const input = {
      ...args,
      report_id: options.reportId(),
      block_id: args.block_id ?? target.value ?? undefined,
    } as unknown as BlockRunIn;
    const answer = await client.api.call('reports.block.run', input);
    if (!signal.aborted) options.onBlock(answer);
    return answer.told;
  }

  function cannot(args: Record<string, unknown>): string {
    options.onCannot(String(args.request ?? ''));
    return 'The notebook says that no available business data can answer this and offers its suggested questions.';
  }

  const tools = computed<AssistantPageTool[]>(() =>
    specs.value.map((spec) => ({
      ...spec,
      description: target.value ? `${spec.description}\nThe person is changing block ${target.value}.` : spec.description,
      run: spec.name === 'run_block' ? run : cannot,
    })),
  );
  useAssistantPageTools(() => (options.canManage() ? tools.value : []));
  onMounted(load);

  return { tools, setTarget: (id: string | null) => (target.value = id), reload: load };
}
