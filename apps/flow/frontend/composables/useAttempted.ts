// A write of Automations whose answer may be lost on its way (base's `useAttemptedWrite`). Pressed again for the same
// automation or gallery card after a lost answer, it is the same attempt, which the server answers with what the first
// made; for another one it is another attempt. A lost answer fails with the screen's sentence that says it could not be
// confirmed, which `wording` shows as it is.
import type { InputOf, OpName, OutputOf } from '@erplora/ui/sdk';

import { useAttemptedWrite } from '../../../../base/frontend/lib/attempted-write';

export function useAttempted<Op extends OpName>(op: Op, of: string, unconfirmed: () => string) {
  const write = useAttemptedWrite(op, of, unconfirmed);
  let lostOn = '';

  async function run(input: Omit<InputOf<Op>, 'attempt_key'>, on = ''): Promise<OutputOf<Op>> {
    if (!write.lost.value || on !== lostOn) write.start();
    lostOn = on;
    try {
      return await write.run(input);
    } catch (failure) {
      throw write.error.value ?? failure;
    }
  }

  return { run, pending: write.pending };
}
