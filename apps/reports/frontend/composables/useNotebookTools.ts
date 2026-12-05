import { type AssistantPageTool, useAssistantPageTools } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { toastError } from '@erplora/ui/shell';
import { computed, onMounted, shallowRef } from 'vue';

import { useT } from '../../../../base/frontend/lib/translate';
import type { BlockOut, BlockRunIn, BlockRunOut, ToolOut } from '../operations';

interface Options {
  reportId: () => string;
  canManage: () => boolean;
  onBlock: (block: BlockRunOut) => void;
  onCannot: (request: string) => void;
  /** The blocks the notebook shows, which read_block answers from. */
  blocks: () => readonly BlockOut[];
}

/** What the model hears of a block it reads: what it asks, the data it reads and its code. */
function readOf(block: BlockOut | undefined, id: string): string {
  if (!block) return JSON.stringify({ error: `No block ${id} in this notebook.` });
  const sources = block.sources.map(({ key, params }) => ({ key, params }));
  return JSON.stringify({ block_id: block.id, request: block.request, sources, code: block.code });
}

/** A change asked before its block was read: the model reads it first, so it rewrites its code instead of a new one. */
function unread(id: string): string {
  const next = `Call read_block with block_id ${id}, then call run_block again with its code rewritten with the change.`;
  return JSON.stringify({ ok: false, block_id: id, next });
}

const changing = (id: string) => `\nThe person is changing block ${id}: read it with read_block first.`;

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
  const target = shallowRef<string | null>(null);
  const read = new Set<string>();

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
    if (target.value && !read.has(target.value)) return unread(target.value);
    const input = {
      ...args,
      report_id: options.reportId(),
      block_id: args.block_id ?? target.value ?? undefined,
    } as unknown as BlockRunIn;
    const answer = await client.api.call('reports.block.run', input);
    if (!signal.aborted) options.onBlock(answer);
    return answer.told;
  }

  function readBlock(args: Record<string, unknown>): string {
    const id = String(args.block_id ?? '');
    const block = options.blocks().find((shown) => shown.id === id);
    if (block) read.add(id);
    return readOf(block, id);
  }

  function cannot(args: Record<string, unknown>): string {
    options.onCannot(String(args.request ?? ''));
    return 'The notebook says that no available business data can answer this and offers its suggested questions.';
  }

  const answers = { run_block: run, read_block: readBlock, cannot_answer: cannot };
  const tools = computed(() => offer(specs.value, target.value, answers));
  useAssistantPageTools(() => (options.canManage() ? tools.value : []));
  onMounted(load);

  function setTarget(id: string | null): void {
    target.value = id;
    read.clear();
  }

  return { tools, setTarget, reload: load };
}
