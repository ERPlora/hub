// The test every screen that stays open after «Save» passes: what the person types while the save is on its way is still
// on screen when the server answers, and still counts as unsaved, so leaving asks first. The guard
// `base/frontend/typed-while-saving.test.ts` asks each of those screens for it.
import type { VueWrapper } from '@vue/test-utils';
import { expect, it } from 'vitest';

import { unsavedOn } from '@erplora/ui/shell';

import type { ApiHandler } from '../../../packages/ui/src/sdk/__tests__/live-harness';
import { settle } from './mount-in-shell';

/** A screen with a change already made, about to be saved. */
export interface SavingScreen {
  wrapper: VueWrapper;
  net: { onApi: (handler: ApiHandler) => void };
  /** What the server answers to the save. */
  answer: unknown;
  /** Presses «Save». */
  save: () => Promise<unknown>;
  /** Types something else, while the save is on its way. */
  type: () => Promise<unknown>;
  /** The live result the save brings to the other screens, when the test sends it. */
  live?: () => Promise<unknown>;
  /** What the screen shows where it was typed. */
  shown: () => unknown;
  /** What was typed. */
  typed: unknown;
}

export function itKeepsWhatIsTypedWhileSaving(open: () => Promise<SavingScreen>, name = 'what is typed while saving stays, still unsaved'): void {
  it(name, async () => {
    const screen = await open();
    const held: ((response: Response) => void)[] = [];
    screen.net.onApi(() => new Promise<Response>((resolve) => void held.push(resolve)));
    await screen.save();
    await settle();
    expect(held, 'the save is on its way, not answered yet').toHaveLength(1);
    await screen.type();
    await settle();
    held[0](Response.json(screen.answer));
    await settle();
    expect(screen.shown(), 'once the server answers').toEqual(screen.typed);
    await screen.live?.();
    await settle();
    expect(screen.shown(), 'once the live result comes').toEqual(screen.typed);
    // The bar looks for what is unsaved inside its `ion-page`: a piece mounted on its own has none around it.
    const page = screen.wrapper.element.parentElement as Element;
    page.classList.add('ion-page');
    expect(unsavedOn(page), 'leaving asks first').toBe(true);
  });
}
