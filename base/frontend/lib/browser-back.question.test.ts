// BASE-F05 — the browser's Back on a screen with unsaved changes, whose own guard asks «Discard changes?» before the
// route changes. While the question waits the browser stays on the screen's entry, so the address is the screen's and
// pressing Back again never runs out of history, also when the list under the screen is the first page of the visit.
import { useSystemBack } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, shallowRef } from 'vue';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';

import { installBrowserBack } from './browser-back';
import { gated } from './history-gate';

const LIST = '/invoice/quotes';
const SHEET = '/invoice/quotes/new';
const routes = ['/', LIST, SHEET].map((path) => ({ path, component: { render: () => null } }));

describe.each([
  ['the first page of the visit', null],
  ['a page with another of the Hub behind it', '/'],
])('a screen with unsaved changes over %s', (_name, behind) => {
  let router: Router;
  let doc: Document;
  let stop: () => void;
  let dirty: boolean;
  let asked: number;
  const leave = vi.fn();

  /** The question's window; answered, it goes. */
  function ask(): Promise<boolean> {
    asked++;
    return new Promise((resolve) => {
      const answer = (discard: boolean) => {
        el.remove();
        resolve(discard);
      };
      const el = Object.assign(doc.createElement('ion-modal'), { overlayIndex: 1, backdropDismiss: true, answer, dismiss: vi.fn(async () => answer(false)) });
      doc.body.append(el);
      el.dispatchEvent(new CustomEvent('willPresent', { bubbles: true }));
    });
  }
  const question = () => doc.querySelector<HTMLElement & { answer: (discard: boolean) => void }>('ion-modal');
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  let press: () => Promise<void>;
  let forward: () => Promise<void>;
  async function answer(discard: boolean): Promise<void> {
    question()!.answer(discard);
    await settle();
  }
  const location = () => router.options.history.location;
  const screen = () => router.currentRoute.value.path;

  beforeEach(async () => {
    [dirty, asked] = [true, 0];
    leave.mockClear();
    doc = document.implementation.createHTMLDocument();
    router = createRouter({ history: gated(createMemoryHistory()), routes });
    const { history } = router.options;
    const go = history.go.bind(history);
    const button = (delta: number) => async () => {
      go(delta);
      await settle();
    };
    [press, forward] = [button(-1), button(1)];
    if (behind) await router.push(behind);
    await router.push({ path: LIST, state: { back: behind } });
    stop = installBrowserBack(router, { doc, leave });
    // The browser's history says what is behind each entry; the one in memory is told.
    await router.push({ path: SHEET, state: { back: LIST } });
    // The screen's own guard, as `onBeforeRouteLeave` adds it: it runs before the ones of every route.
    router.currentRoute.value.matched[0]!.leaveGuards.add(() => !dirty || ask());
  });
  afterEach(() => stop());

  /** `step` asks with the browser on the screen, and «Keep editing» leaves it there. */
  async function asksAndKeeps(step: () => Promise<void>): Promise<void> {
    await step();
    expect(question()).not.toBeNull();
    expect(location()).toBe(SHEET);
    await answer(false);
    expect([screen(), location()]).toEqual([SHEET, SHEET]);
  }

  it('asks every time, and the address stays the screen’s, also while it asks', async () => {
    for (const time of [1, 2, 3]) {
      await asksAndKeeps(press);
      expect(asked).toBe(time);
    }
    expect(leave).not.toHaveBeenCalled();
  });

  it('Back on the question keeps editing, and the next one asks again', async () => {
    await press();
    await press();
    expect(question()).toBeNull();
    expect([screen(), location(), asked]).toEqual([SHEET, SHEET, 1]);

    await press();
    expect(question()).not.toBeNull();
    expect([screen(), location(), asked]).toEqual([SHEET, SHEET, 2]);
  });

  it('while the question is still closing, another Back asks nothing else and leaves nothing', async () => {
    await press();
    const slow = question()! as unknown as { dismiss: () => Promise<void> };
    slow.dismiss = vi.fn(async () => undefined);
    question()!.dispatchEvent(new CustomEvent('willDismiss', { bubbles: true }));
    await press();
    expect([screen(), location(), asked]).toEqual([SHEET, SHEET, 1]);
    expect(slow.dismiss).not.toHaveBeenCalled();
  });

  it('«Discard changes» goes to the list, and the address with it', async () => {
    await press();
    await answer(true);
    expect([screen(), location()]).toEqual([LIST, LIST]);

    // The history is where the browser's own Back leaves it: Forward returns to the screen.
    router.options.history.go(1);
    await settle();
    expect(screen()).toBe(SHEET);
  });

  it('after «Keep editing», «Discard changes» still goes to the list', async () => {
    await press();
    await answer(false);
    await press();
    await answer(true);
    expect([screen(), location()]).toEqual([LIST, LIST]);
  });

  it('with nothing left to save, Back goes at once', async () => {
    await press();
    await answer(false);
    dirty = false;
    await press();
    expect([screen(), location(), asked]).toEqual([LIST, LIST, 1]);
  });

  it('what is open over the screen closes first, with no question', async () => {
    const panel = shallowRef(true);
    const scope = effectScope();
    scope.run(() => useSystemBack(panel, () => (panel.value = false)));
    await press();
    expect([panel.value, asked, screen(), location()]).toEqual([false, 0, SHEET, SHEET]);

    await press();
    expect(asked).toBe(1);
    scope.stop();
  });

  it('with a page ahead in the history, Back and Forward ask and the address stays the screen’s', async () => {
    dirty = false;
    await router.push('/');
    await press();
    dirty = true;
    await asksAndKeeps(press);
    await asksAndKeeps(forward);
    await forward();
    await answer(true);
    expect([screen(), location()]).toEqual(['/', '/']);
  });

  it('a way out that is not a Back asks and leaves the history alone', async () => {
    const going = router.push('/');
    await settle();
    expect(location()).toBe(SHEET);
    await answer(false);
    await going;
    expect([screen(), location()]).toEqual([SHEET, SHEET]);
  });
});
