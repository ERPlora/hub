// A request in the notebook is a turn of the notebook's own assistant, which answers it with a block (or says no data
// can), offered the notebook's tools only while it runs. A new request it answers in words alone left no block: the
// notebook says so, with the suggested questions and «Retry», which asks it again. A change it could not make is no
// such failure: the block stays and the assistant says why.
import { computed, shallowRef } from 'vue';

import type { BlockOut } from '../../../../frontend/generated/operation-types/reports';

export interface NotebookAssistant {
  state: { busy: boolean; thread: { bubbles: { role: string; text?: string; error?: string; stopped?: boolean }[] } };
  ask: (text: string) => Promise<void>;
  retry: () => Promise<void>;
}

interface Options {
  assistant: NotebookAssistant;
  /** The page's tools offered while a request of the notebook runs, for the block it changes (`null`: a new one). */
  offer: (id: string | null) => void;
  withdraw: () => void;
}

interface Request {
  text: string;
  target: BlockOut | null;
}

export function useNotebookAsk(options: Options) {
  const { assistant } = options;
  const cannot = shallowRef('');
  const pendingRequest = shallowRef('');
  /** The block the request in flight brought, once it has one. */
  const pendingBlockId = shallowRef<string | null>(null);
  /** The new request the assistant answered in words alone, without a block. */
  const missed = shallowRef('');
  let answered = false;
  let last: Request = { text: '', target: null };

  function onBlock(id: string): void {
    pendingBlockId.value = id;
    cannot.value = '';
    answered = true;
  }

  function onCannot(request: string): void {
    cannot.value = request;
    answered = true;
  }

  /** `request` sent with `send`, the notebook's tools offered meanwhile. */
  async function run(request: Request, send: () => Promise<void>): Promise<void> {
    cannot.value = '';
    missed.value = '';
    answered = false;
    last = request;
    pendingRequest.value = request.text;
    options.offer(request.target?.id ?? null);
    try {
      await send();
    } finally {
      options.withdraw();
      pendingRequest.value = '';
      pendingBlockId.value = null;
    }
    const bubble = assistant.state.thread.bubbles.at(-1);
    if (!answered && !request.target && !bubble?.error && !bubble?.stopped) missed.value = request.text;
  }

  function ask(text: string, target: BlockOut | null = null): Promise<void> {
    return assistant.state.busy ? Promise.resolve() : run({ text, target }, () => assistant.ask(text));
  }

  const lastError = computed(() => assistant.state.thread.bubbles.at(-1)?.error ?? '');

  /** «Retry»: the request that got no block, asked again; else the assistant's own turn that failed, for that request. */
  function retry(): Promise<void> {
    return missed.value ? ask(missed.value) : run(last, () => assistant.retry());
  }

  return { cannot, missed, pendingRequest, pendingBlockId, lastError, ask, onBlock, onCannot, retry };
}
