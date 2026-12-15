// «Save» of a tips window with an amount: an amount the screen could not read is its judgement, a refusal of the amount
// field the window hands FormModal, which takes it away as soon as the amount changes; nothing runs, and each press
// judges again. Otherwise the command runs and, once done, a toast says so and the window closes. A refusal of the server
// leaves the window open, which shows the command's error.
import type { FormModalError } from '@erplora/ui/components';
import { toastSuccess } from '@erplora/ui/shell';
import { type Ref, shallowRef, watch } from 'vue';

import { judged } from '../../../../base/frontend/lib/judged';
import type { Built } from '../lib/tipInput';

interface Runs<In> {
  run: (input: In) => Promise<unknown>;
}

export function useAmountSave<In>(command: Runs<In>, open: Ref<boolean>, translate: (key: string) => string) {
  /** What the screen judged wrong in the amount at the last press, or nothing. */
  const judgement = shallowRef<FormModalError | null>(null);

  watch(open, (now) => {
    if (now) judgement.value = null;
  });

  async function save(built: Built<In>, done: string): Promise<void> {
    judgement.value = 'errors' in built ? judged({ amount: translate(built.errors.amount) }) : null;
    if ('errors' in built) return;
    try {
      await command.run(built.input);
    } catch {
      return;
    }
    toastSuccess(done);
    open.value = false;
  }

  return { judgement, save };
}
