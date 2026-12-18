// `@erplora/ui/shell` with its toasts as spies (a real toast would leave its timer armed past the test), and the library's
// own toast module with the same ones, for the pieces that say a toast themselves (`CopyLinkButton`, `useRecordWindow`).
// The hub setup mocks both for every test and clears the spies before each one; a test reads them from the shell:
//
//   import { toastSuccess } from '@erplora/ui/shell';  …  expect(toastSuccess).toHaveBeenCalledWith('Saved');
//
// A test of a file leaving the Hub (`download.ts`, `share-file.ts`) also watches the shell's guard against a repeated
// tap, `tapStartedAnAction`; its own mock puts that spy in too, through a dynamic import (`vi.mock` is hoisted):
//
//   vi.mock('@erplora/ui/shell', async (importOriginal) => (await import('../__tests__/toast-spies')).shellWithTapSpy(importOriginal));
import { vi } from 'vitest';

const spies = { toast: vi.fn(), toastSuccess: vi.fn(), toastError: vi.fn(), toastWarning: vi.fn(), toastInfo: vi.fn() };
const tapSpy = { tapStartedAnAction: vi.fn() };

export async function shellWithToastSpies(importOriginal: () => Promise<unknown>): Promise<Record<string, unknown>> {
  return { ...((await importOriginal()) as object), ...spies };
}

export async function shellWithTapSpy(importOriginal: () => Promise<unknown>): Promise<Record<string, unknown>> {
  return { ...(await shellWithToastSpies(importOriginal)), ...tapSpy };
}

export function clearToastSpies(): void {
  for (const spy of [...Object.values(spies), ...Object.values(tapSpy)]) spy.mockClear();
}
