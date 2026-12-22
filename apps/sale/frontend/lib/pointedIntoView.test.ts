// What a choosing sheet of the till rings when its button still asks for something comes into view, once painted.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { bringPointedIntoView } from './pointedIntoView';

function sheet(): { root: HTMLElement; sections: HTMLElement[] } {
  const root = document.createElement('div');
  root.innerHTML = '<section></section><section></section><section></section>';
  return { root, sections: [...root.querySelectorAll('section')] };
}

afterEach(() => vi.restoreAllMocks());

describe('bringPointedIntoView', () => {
  it('scrolls the pointed part of the sheet into view, only as far as it needs', async () => {
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined);
    const { root, sections } = sheet();
    sections[2].setAttribute('data-pointed', '');
    await bringPointedIntoView(root);
    expect(scrolled.mock.contexts).toEqual([sections[2]]);
    expect(scrolled.mock.calls).toEqual([[{ block: 'nearest' }]]);
  });

  it('reads the sheet once the ring has painted, not as the tap marks it', async () => {
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined);
    const { root, sections } = sheet();
    const brought = bringPointedIntoView(root);
    sections[1].setAttribute('data-pointed', '');
    await brought;
    expect(scrolled.mock.contexts).toEqual([sections[1]]);
  });

  it('moves nothing when nothing is pointed at or there is no sheet', async () => {
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined);
    await bringPointedIntoView(sheet().root);
    await bringPointedIntoView(null);
    expect(scrolled).not.toHaveBeenCalled();
  });
});
