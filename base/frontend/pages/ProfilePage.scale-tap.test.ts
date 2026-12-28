// «Interface size» says its value as the finger lifts, and the new size moves the page at once; the click the browser
// makes for that same tap comes after, and on a phone it landed on the palette the new size put under the finger
// («Ocean»), which was then saved for the person. That click only reaches the size's own control.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setThemeScale, themeScale } from '@erplora/ui/shell';

import { flush, memoryStorage } from '../__tests__/mount-base';
import { profile } from '../__tests__/profile-page';

/** What a finger does on `element`: the browser's click that follows a touch says it came from a touch. */
function fingerClick(element: Element): void {
  element.dispatchEvent(new PointerEvent('click', { bubbles: true, cancelable: true, composed: true, pointerType: 'touch', detail: 1 }));
}

function touchDown(element: Element): void {
  element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, composed: true, pointerType: 'touch' }));
}

/** My profile at 70 %, with a finger on «Interface size» that has just lifted on 100 %, before the click of that tap. */
async function sizedByTouch() {
  const page = await profile();
  const range = page.wrapper.get('[data-testid="profile-scale"]').element;
  touchDown(range);
  range.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 100 } }));
  return { ...page, range, ocean: page.wrapper.get('[data-testid="profile-palette-ocean"]').element };
}

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
  setThemeScale(70);
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('My profile › interface size by touch', () => {
  it('a tap on the size changes only the size: its click, landing on a palette, chooses none', async () => {
    const { calls, ocean } = await sizedByTouch();
    fingerClick(ocean);
    await flush();
    expect(themeScale.value).toBe(100);
    expect(calls('/api/me/preferences')).toEqual([]);
    expect(ocean.getAttribute('aria-checked')).toBe('false');
  });

  it('the next tap is the person’s own: a palette tapped after the size changed is chosen', async () => {
    const { calls, range, ocean } = await sizedByTouch();
    fingerClick(range);
    touchDown(ocean);
    fingerClick(ocean);
    await flush();
    expect(calls('/api/me/preferences')).toEqual([{ palette: 'ocean' }]);
  });
});
