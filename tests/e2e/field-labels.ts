// The labels of a form's fields: which of them do not fit their box, and the room the raised ones have over them.
import { expect, type Locator } from '@playwright/test';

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
  await expect.poll(() => roomOverLabel(text, field), { message: `${where}: the text and the label under it` }).toBeCloseTo(8.2, 0);
}

/** The outlined fields of `form` whose raised label has under `least` px of room below what sits right above it (the
 *  field, text or notice before the field, or before the block the field opens, such as a date), each as
 *  `<testid>: <room>`; under 0, that thing covers the label. Something beside the field, in a grid's row, is not above it. */
export async function labelsWithoutRoom(form: Locator, least = 8): Promise<string[]> {
  return form.locator('.input-fill-outline, .select-fill-outline, .textarea-fill-outline').evaluateAll(
    (fields, least) =>
      fields.flatMap((field) => {
        const label = field.shadowRoot?.querySelector('.label-text') ?? field.querySelector('.label-text');
        let block: Element = field;
        while (block.parentElement?.firstElementChild === block && !block.parentElement.matches('form, .ep-form-modal__body')) {
          block = block.parentElement;
        }
        let above = block.previousElementSibling;
        while (above && above.getBoundingClientRect().height === 0) above = above.previousElementSibling;
        if (!label || !above) return [];
        const top = block.getBoundingClientRect().top;
        if (above.getBoundingClientRect().top >= top) return [];
        const room = Math.round(label.getBoundingClientRect().top - above.getBoundingClientRect().bottom);
        return room < least ? [`${field.getAttribute('data-testid') ?? field.tagName}: ${room}`] : [];
      }),
    least,
  );
}

/** The raised label of `field` is at least as far from `above` as that, or as the label of `next` is from `field`. */
export async function expectRoomOverLabel(above: Locator, field: Locator, next: Locator | null, where: string): Promise<void> {
  const least = next ? await roomOverLabel(field, next) : 8;
  await expect.poll(() => roomOverLabel(above, field), { message: `${where}: the label and what is over it` }).toBeGreaterThanOrEqual(least);
}
