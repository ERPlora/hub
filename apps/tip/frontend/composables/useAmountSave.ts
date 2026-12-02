// «Save» of a tips window with an amount: an amount the screen could not read is said under its field and nothing runs;
// otherwise the command runs and, once done, a toast says so and the window closes. A refusal of the server leaves the
// window open, which shows the command's error.
import { toastSuccess } from '@erplora/ui/shell';
import { type Ref, shallowRef } from 'vue';

import type { Built } from '../lib/tipInput';

interface Runs<In> {
  run: (input: In) => Promise<unknown>;
}

export function useAmountSave<In>(command: Runs<In>, open: Ref<boolean>) {
  /** The key of what the screen could not read in the amount. */
  const amountError = shallowRef('');

  async function save(built: Built<In>, done: string): Promise<void> {
    if ('errors' in built) {
      amountError.value = built.errors.amount;
      return;
    }
    amountError.value = '';
    try {
      await command.run(built.input);
    } catch {
      return;
    }
    toastSuccess(done);
    open.value = false;
  }

  return { amountError, save };
}
