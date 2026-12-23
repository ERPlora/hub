// What a screen reader hears of an Ionic button: the `aria-*` of the native button Ionic draws inside it, not the ones
// of its element, where nothing reads them once it has loaded. Ionic only draws it in a component mounted into the
// document (`attachTo: document.body`).
import { expect, vi } from 'vitest';

/** Waits until the native button inside `button` says `value` in `name`; `null`: it does not carry it. */
export async function expectHeard(button: () => Element | null | undefined, name: `aria-${string}`, value: string | null): Promise<void> {
  await vi.waitFor(() => {
    const native = button()?.shadowRoot?.querySelector('button');
    expect(native, 'the native button of the Ionic button').toBeTruthy();
    expect(native?.getAttribute(name)).toBe(value);
  });
}
