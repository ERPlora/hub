// What a page brought into view stays in view while the page fills in, until the person touches it.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { stubResizeObserver } from '../__tests__/resize-observer';
import { keptInView } from './kept-in-view';

afterEach(() => vi.unstubAllGlobals());

describe('keptInView', () => {
  it('shows it at once and each time its box changes size', () => {
    const page = stubResizeObserver();
    const show = vi.fn();
    const stop = keptInView(document.createElement('div'), show);
    expect(show).toHaveBeenCalledTimes(1);
    page.resize(500);
    expect(show).toHaveBeenCalledTimes(2);
    stop();
    page.resize(600);
    expect(show).toHaveBeenCalledTimes(2);
  });

  it.each(['pointerdown', 'wheel', 'keydown'])('leaves the page to the person from the first %s', (act) => {
    const page = stubResizeObserver();
    const show = vi.fn();
    keptInView(document.createElement('div'), show);
    window.dispatchEvent(new Event(act));
    page.resize(500);
    expect(show).toHaveBeenCalledTimes(1);
    expect(page.observed()).toEqual([]);
  });
});
