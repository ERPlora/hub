import { describe, expect, it, vi } from 'vitest';

import { clearToastSpies, shellWithTapSpy, shellWithToastSpies } from './toast-spies';

const TOASTS = ['toast', 'toastSuccess', 'toastError', 'toastWarning', 'toastInfo'];

describe('shellWithToastSpies', () => {
  it('turns every toast of the shell into a spy and keeps the rest of it', async () => {
    const real = Object.fromEntries([...TOASTS, 'dismissToast', 'createShell'].map((name) => [name, () => name]));

    const shell = await shellWithToastSpies(async () => real);

    expect(TOASTS.filter((name) => !vi.isMockFunction(shell[name]))).toEqual([]);
    expect(shell.dismissToast).toBe(real.dismissToast);
    expect(shell.createShell).toBe(real.createShell);
  });

  it('forgets what each toast was said by the time the next test clears them', async () => {
    const shell = await shellWithToastSpies(async () => ({}));
    for (const name of TOASTS) (shell[name] as (text: string) => void)('Saved');

    clearToastSpies();

    expect(TOASTS.filter((name) => vi.mocked(shell[name] as () => void).mock.calls.length)).toEqual([]);
  });
});

describe('shellWithTapSpy', () => {
  it('is the shell with its toasts as spies and its guard against a repeated tap as a spy too', async () => {
    const real = Object.fromEntries([...TOASTS, 'tapStartedAnAction', 'createShell'].map((name) => [name, () => name]));

    const shell = await shellWithTapSpy(async () => real);

    expect([...TOASTS, 'tapStartedAnAction'].filter((name) => !vi.isMockFunction(shell[name]))).toEqual([]);
    expect(shell.createShell).toBe(real.createShell);
  });

  it('forgets the taps it was told by the time the next test clears the spies', async () => {
    const shell = await shellWithTapSpy(async () => ({}));
    (shell.tapStartedAnAction as () => void)();

    clearToastSpies();

    expect(vi.mocked(shell.tapStartedAnAction as () => void).mock.calls).toEqual([]);
  });
});
