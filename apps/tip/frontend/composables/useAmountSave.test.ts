// What a tips window with an amount does on «Save»: an amount the screen could not read is said under its field and
// nothing runs; otherwise the command runs, and once it is done a toast says so and the window closes; a refusal of the
// server leaves the window open.
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

import { useAmountSave } from './useAmountSave';

function setup(run: (input: { amount: number }) => Promise<unknown> = vi.fn(async () => ({}))) {
  const open = ref(true);
  return { open, run, ...useAmountSave({ run }, open) };
}

describe('useAmountSave', () => {
  it('runs the command with the input, says it is done and closes the window', async () => {
    const s = setup();
    await s.save({ input: { amount: 850 } }, 'Shift tips declared.');
    expect(s.run).toHaveBeenCalledWith({ amount: 850 });
    expect(toastSuccess).toHaveBeenCalledWith('Shift tips declared.');
    expect([s.open.value, s.amountError.value]).toEqual([false, '']);
  });

  it('an amount it could not read is said under its field and nothing runs, until one it can read', async () => {
    const s = setup();
    await s.save({ errors: { amount: 'tip.declare.amountInvalid' } }, 'Done.');
    expect(s.run).not.toHaveBeenCalled();
    expect([s.open.value, s.amountError.value]).toEqual([true, 'tip.declare.amountInvalid']);
    await s.save({ input: { amount: 1 } }, 'Done.');
    expect(s.amountError.value).toBe('');
  });

  it('a refusal of the server leaves the window open, without a toast', async () => {
    const s = setup(
      vi.fn(async () => {
        throw new Error('refused');
      }),
    );
    await s.save({ input: { amount: 1 } }, 'Done.');
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(s.open.value).toBe(true);
  });
});
