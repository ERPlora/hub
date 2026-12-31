// Puts a value in a field as a person does, by the kind of field it is: typed into its box, chosen among its options,
// ticked, picked in the calendar or the clock of a date or time field, or searched and chosen in its list. What does not
// fit is thrown, with what the person would be told.
import { type Field, kindOf, optionsOf, valueOf } from './fields';
import { clean, isSeen, OPENING_MS, until } from './layer';

const fold = (text: string): string => clean(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Which of `labels` is the one said: the one called so, or the only one with those words; -1 for none. */
function pickOption(labels: string[], said: string): number {
  const wanted = fold(said);
  const exact = labels.findIndex((label) => fold(label) === wanted);
  if (exact >= 0) return exact;
  const having = labels.flatMap((label, index) => (fold(label).includes(wanted) ? [index] : []));
  return having.length === 1 ? having[0] : -1;
}

function textOf(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
  throw new Error('Write it as a text or a number.');
}

/** Writes in the field's box and says so as a keystroke does: Ionic hands it to the page's model. */
export function typeIn(el: Field, text: string): void {
  const box = el.matches('input, textarea') ? el : el.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
  if (!box) throw new Error('This field has nowhere to write.');
  box.value = text;
  box.dispatchEvent(new Event('input', { bubbles: true }));
}

const said = (el: Element, detail: object): boolean => el.dispatchEvent(new CustomEvent('ionChange', { bubbles: true, detail }));

function yesOrNo(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (value === 'true' || value === 'false') return value === 'true';
  throw new Error('Write true or false.');
}

function tick(el: Field, value: unknown): void {
  const checked = yesOrNo(value);
  if (el.matches('input')) {
    if (el.checked !== checked) el.click();
    return;
  }
  el.checked = checked;
  said(el, { checked, value: el.value });
}

function choose(el: Field, value: unknown): void {
  const options = optionsOf(el);
  const labels = options.map(({ label }) => label);
  const chosen = (Array.isArray(value) ? value : [value]).map((one) => {
    const at = pickOption(labels, textOf(one));
    if (at < 0) throw new Error(`It is none of its options: ${labels.join(', ')}.`);
    return options[at].value;
  });
  el.value = kindOf(el) === 'choices' ? chosen : chosen[0];
  if (el.matches('select')) el.dispatchEvent(new Event('change', { bubbles: true }));
  else said(el, { value: el.value });
}

const SHAPES = {
  date: { shape: /^\d{4}-\d{2}-\d{2}$/, how: 'Write the day as YYYY-MM-DD.' },
  time: { shape: /^\d{2}:\d{2}$/, how: 'Write the time as HH:MM, in 24 hours.' },
};

const openPicker = (): HTMLElement | undefined => [...document.querySelectorAll<HTMLElement>('ion-datetime')].filter(isSeen).at(-1);

type Overlay = HTMLElement & { animated?: boolean; dismiss?: () => Promise<boolean> };

/** Runs `step` with Ionic's animation of `overlay` off, so it opens and closes at once; the person's next opening
 *  animates as always. */
async function atOnce(overlay: Overlay | null | undefined, step: () => Promise<void>): Promise<void> {
  if (!overlay) return step();
  const before = overlay.animated;
  overlay.animated = false;
  try {
    await step();
  } finally {
    overlay.animated = before;
  }
}

/** The field only shows the value: its calendar or its clock, opened, is what takes it, as its Done does. */
async function pick(el: Field, kind: 'date' | 'time', value: unknown): Promise<void> {
  const text = textOf(value);
  if (!SHAPES[kind].shape.test(text)) throw new Error(SHAPES[kind].how);
  let closed = false;
  await atOnce(el.closest('.ep-picker-field')?.querySelector<Overlay>('ion-popover'), async () => {
    el.click();
    if (!(await until(() => !!openPicker(), OPENING_MS))) throw new Error('Its calendar did not open.');
    const picker = openPicker()!;
    picker.dispatchEvent(new CustomEvent('ionChange', { detail: { value: text } }));
    closed = await until(() => !picker.isConnected || !isSeen(picker), OPENING_MS);
    // One that does not close by itself is closed as its Cancel does: nothing is left open over the form.
    if (!closed) await picker.closest<Overlay>('ion-popover, ion-modal')?.dismiss?.();
  });
  // The field shows what its picker took a moment after it closes.
  if (!closed || !(await until(() => valueOf(el) === text, OPENING_MS))) throw new Error(`It did not take ${text}.`);
}

/** Types the words and waits for the list to answer them: it says it is busy while the server is asked. */
async function answered(el: Field, words: string): Promise<HTMLElement> {
  typeIn(el, words);
  const listId = el.querySelector('input')?.getAttribute('aria-controls') ?? '';
  if (!(await until(() => !!document.getElementById(listId), OPENING_MS))) throw new Error('Its list did not open.');
  const list = document.getElementById(listId)!;
  await until(() => list.getAttribute('aria-busy') !== 'true', OPENING_MS);
  return list;
}

/** Chooses the option called so, or the only one found, or closes the list; the list is gone when it ends, so nothing
 *  of it gives the focus back later. */
async function chooseIn(el: Field, list: HTMLElement, words: string): Promise<void> {
  const options = [...list.querySelectorAll<HTMLElement>('[role="option"]')];
  const labels = options.map((option) => clean(option.innerText));
  const at = labels.length === 1 ? 0 : pickOption(labels, words);
  if (at >= 0) options[at].click();
  else el.querySelector('input')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await until(() => !list.isConnected || !isSeen(list), OPENING_MS);
  if (at < 0) throw new Error(labels.length ? `Several options fit, say which: ${labels.slice(0, 10).join('; ')}.` : 'No option fits that.');
}

async function searchAndChoose(el: Field, value: unknown): Promise<void> {
  const words = textOf(value);
  await atOnce(el.closest('.combo')?.querySelector<Overlay>('ion-popover'), async () => chooseIn(el, await answered(el, words), words));
}

export async function fillField(el: Field, value: unknown): Promise<void> {
  const kind = kindOf(el);
  if (kind === 'yes_no') return tick(el, value);
  if (kind === 'choice' || kind === 'choices') return choose(el, value);
  if (kind === 'date' || kind === 'time') return pick(el, kind, value);
  if (kind === 'search_choice') return searchAndChoose(el, value);
  return typeIn(el, textOf(value));
}
