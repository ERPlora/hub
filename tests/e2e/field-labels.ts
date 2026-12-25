// The labels of a form's fields: which of them do not fit their box, and the room the raised ones have over them.
import { expect, type Locator } from '@playwright/test';

import { untilStill } from './still';
import { inRoboto } from './text-cut';

/** The fields of `form` whose label does not fit and is cut with «…» (none should be). */
export async function cutLabels(form: Locator): Promise<string[]> {
  return form.locator('ion-input, ion-select, ion-textarea').evaluateAll((fields) =>
    fields.flatMap((field) => {
      const label = field.shadowRoot?.querySelector('.label-text') ?? field.querySelector('.label-text');
      return label && label.scrollWidth > label.clientWidth ? [field.getAttribute('data-testid') ?? field.tagName] : [];
    }),
  );
}

/** How many px the raised label of `field` is under the box of `above`, a text or another field (under 0, on it). */
async function roomOverLabel(above: Locator, field: Locator): Promise<number> {
  const upper = await above.elementHandle();
  return field.evaluate((host, upper) => {
    const label = host.shadowRoot?.querySelector('.label-text') ?? host.querySelector('.label-text');
    if (!label || !upper) return NaN;
    return label.getBoundingClientRect().top - upper.getBoundingClientRect().bottom;
  }, upper);
}

/** The raised label of `field` is as far from the text over it as most forms put a label from the field over it: 14px
 *  between the boxes, less the 6px a label rises over its own. */
export async function expectTextClearOfLabel(text: Locator, field: Locator, where: string): Promise<void> {
  // In the tablets' font: the room under a text follows the line height of its font, which differs from one machine's to
  // another's.
  expect(await inRoboto(text.page()), `${where}: Roboto loaded`).toBe(true);
  await expect.poll(() => roomOverLabel(text, field), { message: `${where}: the text and the label under it` }).toBeCloseTo(8.2, 0);
}

/** What `labelsWithoutRoom` reads of a form: how many raised labels it measured, and those with too little room. */
export interface LabelRooms {
  measured: number;
  short: string[];
}

/** The raised labels of the outlined fields of `form` against what sits right above each field (the field, text or
 *  notice before it, or before the block the field opens, such as a date): how many it measured, and those with under
 *  `least` px of room, each as `<testid>: <room>` (under 0, that thing covers the label). A label still inside its
 *  empty field is not raised, and something beside the field, in a grid's row, is not above it. */
export async function labelsWithoutRoom(form: Locator, least = 8): Promise<LabelRooms> {
  const rooms = await form.locator('.input-fill-outline, .select-fill-outline, .textarea-fill-outline').evaluateAll((fields) =>
    fields.flatMap((field) => {
      const label = field.shadowRoot?.querySelector('.label-text') ?? field.querySelector('.label-text');
      let block: Element = field;
      while (block.parentElement?.firstElementChild === block && !block.parentElement.matches('form, .ep-form-modal__body')) {
        block = block.parentElement;
      }
      let above = block.previousElementSibling;
      while (above && above.getBoundingClientRect().height === 0) above = above.previousElementSibling;
      const top = field.getBoundingClientRect().top;
      const raised = label && label.getBoundingClientRect().top < top;
      if (!raised || !above || above.getBoundingClientRect().top >= block.getBoundingClientRect().top) return [];
      const room = Math.round(label.getBoundingClientRect().top - above.getBoundingClientRect().bottom);
      return [{ field: field.getAttribute('data-testid') ?? field.tagName, room }];
    }),
  );
  return { measured: rooms.length, short: rooms.filter(({ room }) => room < least).map(({ field, room }) => `${field}: ${room}`) };
}

/** `form` raises at least one label under something, and every raised label has its room (see `labelsWithoutRoom`).
 *  A label rises a frame or more after its field takes a value: the room is measured once one has risen and stopped. */
export async function expectLabelsClear(form: Locator, where: string): Promise<void> {
  const soft = expect.configure({ soft: true });
  await soft
    .poll(async () => (await labelsWithoutRoom(form)).measured, { message: `${where}: raised labels under something, measured` })
    .toBeGreaterThan(0);
  await untilStill(form.page());
  soft((await labelsWithoutRoom(form)).short, `${where}: labels without room`).toEqual([]);
}

/** Chrome lays a page out in 64ths of a px and a raised label is scaled, so two rooms laid out alike can read a few
 *  millionths of a px apart: within half of that, they are the same room. */
const SAME_ROOM_PX = 1 / 128;

/** The raised label of `field` is at least as far from `above` as that, or as the label of `next` is from `field`. */
export async function expectRoomOverLabel(above: Locator, field: Locator, next: Locator | null, where: string): Promise<void> {
  const least = next ? await roomOverLabel(field, next) : 8;
  await expect
    .poll(() => roomOverLabel(above, field), { message: `${where}: the label and what is over it` })
    .toBeGreaterThanOrEqual(least - SAME_ROOM_PX);
}
