// A till sheet that holds what the person typed or picked (BASE-F05): with something in it, Back, its «Cancel» (when it
// has one), the «×», Escape and a tap outside ask «Discard changes?» and «Keep editing» keeps it; as opened, each of
// them closes it at once. Each sheet test registers both with `itAsksBeforeClosingWithSomethingIn`.
import { it } from 'vitest';
import type { Component } from 'vue';

import {
  expectUnsavedFormAsksBeforeClosing,
  expectUntouchedWindowClosesAtOnce,
} from '../../../../../../base/frontend/__tests__/unsaved-form';
import { mountSale, settle } from '../../../__tests__/mount-sale';

export type MountedSheet = Awaited<ReturnType<typeof mountSale>>;

export interface SheetCase {
  sheet: Component;
  testid: string;
  /** Its props besides `open`, `pending` and `error`. */
  props?: Record<string, unknown>;
  /** Whether it reads the business (its money): the stream is opened and answered. */
  live?: boolean;
  /** Types or picks something in it, through its own controls. */
  change: (m: MountedSheet) => Promise<void>;
  /** Leaves it as it opened. */
  restore: (m: MountedSheet) => Promise<void>;
}

/** Types `text` in the text box or field whose `data-testid` is `testid`, as a person does. */
export async function typeIn(m: MountedSheet, testid: string, text: string): Promise<void> {
  const box = m.inDoc(testid) as HTMLInputElement | HTMLTextAreaElement;
  box.value = text;
  box.dispatchEvent(new Event('input'));
  await settle();
}

/** Presses the till's keypad keys (`pos-key-<key>`). */
export async function pressKeys(m: MountedSheet, ...keys: string[]): Promise<void> {
  for (const key of keys) {
    m.inDoc(`pos-key-${key}`)!.click();
    await settle();
  }
}

export function itAsksBeforeClosingWithSomethingIn(sheet: SheetCase): void {
  const mounted = async (): Promise<MountedSheet> => {
    const m = await mountSale(sheet.sheet, { props: { open: true, pending: false, error: null, ...sheet.props } });
    if (sheet.live) await m.live();
    await settle();
    return m;
  };

  it('with something in it, Back, «Cancel», the «×», Escape and a tap outside ask «Discard changes?»; «Keep editing» keeps it', async () => {
    const m = await mounted();
    await expectUnsavedFormAsksBeforeClosing({ overlay: () => m.inDoc(sheet.testid), change: () => sheet.change(m), restore: () => sheet.restore(m) });
  });

  it('as opened, each way out closes it at once', async () => {
    await expectUntouchedWindowClosesAtOnce(await mounted(), sheet.testid);
  });
}
