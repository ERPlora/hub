// A write of the drawer whose answer may be lost on its way, on a phone or a tablet whose coverage comes and goes
// (CASH_REGISTER-F05, F06). It carries the key of its attempt, the same on a retry, so the server answers with what the
// first try recorded instead of recording it again. `lost` says that the last answer never came: whether it was
// recorded is unknown, and the window says so instead of saying that it failed.
import { type InputOf, type OutputOf, useCommand } from '@erplora/ui/sdk';
import { shallowRef } from 'vue';

import { attemptAt } from '../../../../base/frontend/lib/attempt';

type Write = 'cash_register.movement.add' | 'cash_register.count.add';

export function useAttemptedWrite<Op extends Write>(op: Op, of: string) {
  const command = useCommand<Write>(op);
  const attempt = attemptAt(of);
  const lost = shallowRef(false);

  /** The window opens again: what it sends next is another attempt. */
  function start(): void {
    attempt.done();
    lost.value = false;
    command.error.value = null;
  }

  async function run(input: Omit<InputOf<Op>, 'attempt_key'>): Promise<OutputOf<Op>> {
    try {
      const recorded = await command.run({ ...input, attempt_key: attempt.key() } as InputOf<Write>);
      attempt.done();
      lost.value = false;
      return recorded as OutputOf<Op>;
    } catch (reason) {
      lost.value = attempt.lost(reason);
      throw reason;
    }
  }

  return { run, start, lost, pending: command.pending, error: command.error };
}
