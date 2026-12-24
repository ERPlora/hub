// A window with something still to fill in keeps its main button on: pressing it marks what is missing and sends nothing.
import { expect } from 'vitest';

import { click } from './mount-in-shell';

const FILL_IN = /Fill in this field\.|Rellena este campo\./;

/** The `name` of `field` or of what holds it: Ionic's elements keep it as a property. */
function nameOf(field: Element): string {
  for (let el: Element | null = field; el; el = el.parentElement) {
    const name = (el as { name?: unknown }).name || el.getAttribute('name');
    if (typeof name === 'string' && name) return name;
  }
  return field.outerHTML;
}

/** Presses a window's main button and answers the names of the fields it leaves marked, in their order on screen, and
 *  last what it says on top of them, if anything. */
export async function markedOnPress(button: Element | null | undefined): Promise<string[]> {
  expect((button as { disabled?: boolean } | null | undefined)?.disabled, 'the button is on').toBeFalsy();
  await click(button ?? null);
  const form = button?.closest('form');
  if (!form) throw new Error('the button is in no form');
  const marked = [...form.querySelectorAll('.ion-invalid, fieldset')].filter(
    (field) => field.matches('.ion-invalid') || (!field.querySelector('.ion-invalid') && FILL_IN.test(field.textContent ?? '')),
  );
  const onTop = form.querySelector('.ep-form-modal__error')?.textContent?.trim();
  return [...new Set(marked.map(nameOf)), ...(onTop ? [onTop] : [])];
}
