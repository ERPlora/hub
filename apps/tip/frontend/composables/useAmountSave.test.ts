// What a tips window with an amount does on «Save»: an amount the screen could not read is its judgement, a refusal of the
// amount field the window hands FormModal (which takes it away as soon as the amount changes), and nothing runs; each
// press judges again, and opening the window again starts without it. Otherwise the command runs, and once it is done a
// toast says so and the window closes; a refusal of the server leaves the window open.
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';

import { useAmountSave } from './useAmountSave';

const SAID: Record<string, string> = { 'tip.declare.amountInvalid': 'Write an amount of zero or more.' };

function setup(run: (input: { amount: number }) => Promise<unknown> = vi.fn(async () => ({}))) {
  const open = ref(true);
  return { open, run, ...useAmountSave({ run }, open, (key) => SAID[key] ?? key) };
}

describe('useAmountSave', () => {
  it('runs the command with the input, says it is done and closes the window', async () => {
    const s = setup();
    await s.save({ input: { amount: 850 } }, 'Shift tips declared.');
    expect(s.run).toHaveBeenCalledWith({ amount: 850 });
    expect(toastSuccess).toHaveBeenCalledWith('Shift tips declared.');
    expect([s.open.value, s.judgement.value]).toEqual([false, null]);
  });

  it('an amount it could not read is judged as a refusal of the amount field, in words, and nothing runs, until one it can read', async () => {
    const s = setup();
    await s.save({ errors: { amount: 'tip.declare.amountInvalid' } }, 'Done.');
    expect(s.run).not.toHaveBeenCalled();
    expect([s.open.value, s.judgement.value]).toEqual([true, { message: 'Write an amount of zero or more.', fields: { amount: 'Write an amount of zero or more.' } }]);
    await s.save({ input: { amount: 1 } }, 'Done.');
    expect(s.judgement.value).toBeNull();
  });

  it('each press judges again: the same mistake is a new judgement, so the window says it again', async () => {
    const s = setup();
    await s.save({ errors: { amount: 'tip.declare.amountInvalid' } }, 'Done.');
    const first = s.judgement.value;
    await s.save({ errors: { amount: 'tip.declare.amountInvalid' } }, 'Done.');
    expect(s.judgement.value).toEqual(first);
    expect(s.judgement.value).not.toBe(first);
  });

  it('opening the window again starts without the last judgement', async () => {
    const s = setup();
    await s.save({ errors: { amount: 'tip.declare.amountInvalid' } }, 'Done.');
    s.open.value = false;
    await nextTick();
    s.open.value = true;
    await nextTick();
    expect(s.judgement.value).toBeNull();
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
