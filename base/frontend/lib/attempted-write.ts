// A write whose answer may be lost on its way, on a phone or a tablet whose coverage comes and goes. It carries the key
// of its attempt (`attempt.ts`), the same on a retry, so the server answers with what the first try made instead of
// making it again. `lost` says that the last answer never came: whether the write was made is unknown, and the window
// says so instead of saying that it failed: `error` is then what `unconfirmed` says in the window's own words, when given.
import { ApiError, type InputArgs, type InputOf, type OpName, type OutputOf, useCommand } from '@erplora/ui/sdk';
import { computed, shallowRef } from 'vue';

import { attemptAt } from './attempt';

export function useAttemptedWrite<Op extends OpName>(op: Op, of: string, unconfirmed?: () => string) {
  const command = useCommand(op);
  const attempt = attemptAt(of);
  const lost = shallowRef(false);

  const error = computed(() => (lost.value && unconfirmed ? new ApiError(0, 'answer_lost', unconfirmed()) : command.error.value));

  /** The window opens again: what it sends next is another attempt. */
  function start(): void {
    attempt.done();
    lost.value = false;
    command.error.value = null;
  }

  async function run(input: Omit<InputOf<Op>, 'attempt_key'>): Promise<OutputOf<Op>> {
    try {
      const made = await command.run(...([{ ...input, attempt_key: attempt.key() }] as InputArgs<Op>));
      attempt.done();
      lost.value = false;
      return made;
    } catch (reason) {
      lost.value = attempt.lost(reason);
      throw reason;
    }
  }

  return { run, start, lost, pending: command.pending, error };
}
