// The room between a notice and what is right over and under it: with none, the two read as one block.
import { expect, type Locator } from '@playwright/test';

import { untilStill } from './still';

/** The least room, in CSS px, that tells two blocks apart. */
const LEAST = 8;

/** The room over and under `block`, up to the next thing with a height on each side; `null` where there is none within
 *  its page or window. */
async function roomAround(block: Locator): Promise<{ over: number | null; under: number | null }> {
  return block.evaluate((host) => {
    const box = host.getBoundingClientRect();
    const beside = (side: 'previousElementSibling' | 'nextElementSibling'): DOMRect | null => {
      for (let node: Element | null = host; node && !node.matches('ion-content, ion-modal'); node = node.parentElement) {
        for (let near = node[side]; near; near = near[side]) {
          const rect = near.getBoundingClientRect();
          if (rect.height > 0 && getComputedStyle(near).position !== 'absolute') return rect;
        }
      }
      return null;
    };
    const over = beside('previousElementSibling');
    const under = beside('nextElementSibling');
    return { over: over && Math.round(box.top - over.bottom), under: under && Math.round(under.top - box.bottom) };
  });
}

/** `block` touches neither what is over it nor what is under it. */
export async function expectApart(block: Locator, where: string): Promise<void> {
  await untilStill(block.page());
  const room = await roomAround(block);
  expect([room.over, room.under].filter((side) => side !== null), `${where}: something beside it to measure`).not.toEqual([]);
  if (room.over !== null) expect(room.over, `${where}: the room over it`).toBeGreaterThanOrEqual(LEAST);
  if (room.under !== null) expect(room.under, `${where}: the room under it`).toBeGreaterThanOrEqual(LEAST);
}
