// Deactivating and restoring a row of a list of Taxes that keeps what is deactivated (Rules, Categories): «Deactivate»
// asks first and its refusal stays in the dialog; «Restore» goes at once, its row busy meanwhile, and a refusal is a
// toast with the server's words. Once done, a toast says which row and what it is now, as a tablet folds the column away.
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

import { useActiveSwitch } from './useActiveSwitch';

type Row = { key: string };

const WORDS: Record<string, string> = { 'tax.state.active': 'Active', 'tax.state.inactive': 'Deactivated' };
const t = (key: string, named?: Record<string, unknown>) => WORDS[key] ?? `${String(named?.name)}: ${String(named?.state)}.`;

function command(fails?: string) {
  const error = ref<unknown>(null);
  const run = vi.fn(async (input: { key: string }) => {
    if (fails) {
      error.value = fails;
      throw new Error(fails);
    }
    return input;
  });
  return { run, error, pending: ref(false) };
}

function setup(fails: { off?: string; on?: string } = {}) {
  const deactivation = command(fails.off);
  const activation = command(fails.on);
  const toggle = useActiveSwitch<Row, { key: string }>({ deactivation, activation, refOf: (row) => ({ key: row.key }), idOf: (row) => row.key, nameOf: (row) => `Row ${row.key}`, t });
  return { ...toggle, deactivation, activation };
}

describe('useActiveSwitch', () => {
  it('«Deactivate» opens the question with no refusal of before, and sends only once confirmed', async () => {
    const s = setup();
    s.deactivation.error.value = 'old';
    s.askToDeactivate({ key: 'a' });
    expect([s.confirmOpen.value, s.deactivation.error.value]).toEqual([true, null]);
    expect(s.deactivation.run).not.toHaveBeenCalled();
    await s.deactivate();
    expect(s.deactivation.run).toHaveBeenCalledWith({ key: 'a' });
    expect(s.confirmOpen.value).toBe(false);
    expect(toastSuccess).toHaveBeenCalledExactlyOnceWith('Row a: Deactivated.', { id: 'row-changed' });
  });

  it('a refused deactivation keeps the question open', async () => {
    const s = setup({ off: 'Already deactivated.' });
    s.askToDeactivate({ key: 'a' });
    await s.deactivate();
    expect([s.confirmOpen.value, s.deactivation.error.value]).toEqual([true, 'Already deactivated.']);
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('«Restore» sends at once with its row busy, and a refusal is a toast with the server’s words', async () => {
    const s = setup({ on: 'Already active.' });
    const restoring = s.restore({ key: 'b' });
    expect(s.restoring.value).toBe('b');
    await restoring;
    expect(s.activation.run).toHaveBeenCalledWith({ key: 'b' });
    expect(s.restoring.value).toBeNull();
    expect(toastError).toHaveBeenCalledWith('Already active.');
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('a row restored says so by its name', async () => {
    await setup().restore({ key: 'b' });
    expect(toastSuccess).toHaveBeenCalledExactlyOnceWith('Row b: Active.', { id: 'row-changed' });
  });
});
