// The till keeps every tile mounted and hides what the chip in use does not show (`v-show`): what is on screen is what
// no `display: none` hides, the tile itself or anything above it.
import type { VueWrapper } from '@vue/test-utils';

export function onScreen(el: Element, root: Element): boolean {
  for (let node: Element | null = el; node && node !== root; node = node.parentElement) {
    if ((node as HTMLElement).style.display === 'none') return false;
  }
  return true;
}

/** Every tile in `wrapper`, shown or not, by its test id. */
export function tilesOf(wrapper: VueWrapper): Map<string, Element> {
  return new Map(wrapper.findAll('ion-button.pos-tile').map((tile) => [tile.attributes('data-testid')!, tile.element]));
}

/** The test ids of the tiles on screen, in order. */
export function tilesOnScreen(wrapper: VueWrapper): string[] {
  const root = wrapper.element as Element;
  return [...tilesOf(wrapper)].filter(([, el]) => onScreen(el, root)).map(([id]) => id);
}

/** Whether the element with `testid` is in `wrapper` and on screen. */
export function shownById(wrapper: VueWrapper, testid: string): boolean {
  const found = wrapper.find(`[data-testid="${testid}"]`);
  return found.exists() && onScreen(found.element, wrapper.element as Element);
}
