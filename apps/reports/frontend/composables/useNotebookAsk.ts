// A request in the notebook is a turn of the shell's assistant, which answers it with a block (or says no data can).
// A new request it answers in words alone left no block: that is a failure the notebook shows, with «Retry», which
// asks it again. A change it could not make is no such failure: the block stays and the assistant says why.
import { computed, shallowRef } from 'vue';

import type { BlockOut } from '../operations';

/** The code the notebook shows a request answered without a block with. */
export const NO_BLOCK = 'reports.no_block';

export interface NotebookAssistant {
  state: { busy: boolean; thread: { bubbles: { role: string; text?: string; error?: string; stopped?: boolean }[] } };
  ask: (text: string) => Promise<void>;
  retry: () => Promise<void>;
}

interface Options {
  assistant: NotebookAssistant;
  /** The block a change is asked of, to the page's tools; `null` for a new block. */
  setTarget: (id: string | null) => void;
}

export function useNotebookAsk(options: Options) {
  const { assistant } = options;
  const cannot = shallowRef('');
  const pendingRequest = shallowRef('');
  const pendingBlockId = shallowRef<string | null>(null);
  const missed = shallowRef('');
  let answered = false;

  function onBlock(id: string): void {
    pendingBlockId.value = id;
    cannot.value = '';
    answered = true;
  }

  function onCannot(request: string): void {
    cannot.value = request;
    answered = true;
  }

  async function ask(text: string, target: BlockOut | null = null): Promise<void> {
    if (assistant.state.busy) return;
    cannot.value = '';
    missed.value = '';
    answered = false;
    pendingRequest.value = text;
    pendingBlockId.value = target?.id ?? null;
    options.setTarget(target?.id ?? null);
    try {
      await assistant.ask(text);
    } finally {
      options.setTarget(null);
      pendingRequest.value = '';
      pendingBlockId.value = null;
    }
    const last = assistant.state.thread.bubbles.at(-1);
    if (!answered && !target && !last?.error && !last?.stopped) missed.value = text;
  }

  const lastError = computed(() => assistant.state.thread.bubbles.at(-1)?.error ?? (missed.value ? NO_BLOCK : ''));

  /** «Retry»: the request that got no block, asked again; else the assistant's own turn that failed. */
  function retry(): Promise<void> {
    return missed.value ? ask(missed.value) : assistant.retry();
  }

  return { cannot, pendingRequest, pendingBlockId, lastError, ask, onBlock, onCannot, retry };
}
