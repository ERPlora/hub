// The screen as the model hears it: its title, its forms with their fields and buttons, its rows and what else it
// says, each control with a number. Numbers run on from one reading to the next, so one of an earlier reading never
// names another control.
import { captionOf, describeField, type FieldReading, type FieldValue, FIELDS, fieldsIn, TAB_BARS } from './fields';
import { clean, isSeen } from './layer';
import { isItemButton, mayPress, nameOf, opensByName, type Pressable } from './press';
import { fitted } from './size';

export interface NumberedField extends FieldReading {
  n: number;
}

export interface ButtonReading {
  n: number;
  label: string;
  /** Only the person presses it. */
  person?: true;
}

export interface FormReading {
  fields: NumberedField[];
  buttons: ButtonReading[];
}

export interface ScreenReading {
  route: string;
  title: string;
  window?: true;
  notices?: string[];
  forms?: FormReading[];
  fields?: NumberedField[];
  buttons: ButtonReading[];
  rows?: { n: number; text: string }[];
  rows_total?: number;
  text?: string;
  /** Controls were left out to keep the reading within its limit. */
  incomplete?: true;
  note?: string;
}

/** What a number of the reading names, and the value its field had then. */
export interface Numbered {
  el: HTMLElement;
  value?: FieldValue;
}

export interface Reading {
  screen: ScreenReading;
  numbered: Map<number, Numbered>;
  /** The first number of the next reading. */
  next: number;
}

export { MAX_READING } from './size';

const BUTTONS = 'ion-button, ion-back-button, ion-fab-button, button, a[href], summary, [role="tab"], ion-segment-button, ion-tab-button, ion-item[button], ion-item[href]';
const ROWS = '.data-table__row';
const NOTICES = '.inline-feedback, [role="alert"]';
const NOT_TEXT = `ion-header, ${NOTICES}, ${ROWS}, ${BUTTONS}, ${FIELDS}, style, script`;
const MAX_ROWS = 25;
const MAX_ROW_TEXT = 200;
const MAX_TEXT = 1500;

/** Whether `el` is inside an element of `selector` that belongs to `layer` (a window may be declared inside anything). */
function inside(el: Element, selector: string, layer: Element): boolean {
  const found = el.closest(selector);
  return found !== null && found !== el && layer.contains(found) && found !== layer;
}

/** The app's bar is the same on every page: only the page's own actions whose names say they open are read. */
const isBarNoise = (el: Pressable, layer: Element): boolean =>
  inside(el, '.app-topbar', layer) && (inside(el, 'ion-buttons[slot="start"]', layer) || !opensByName(el));

/** A button inside a field is part of it, but the tabs of the app's bars. */
const inField = (el: Element, layer: Element): boolean => inside(el, FIELDS, layer) && !inside(el, TAB_BARS, layer);

function buttonsIn(layer: HTMLElement): Pressable[] {
  return [...layer.querySelectorAll<Pressable>(`${BUTTONS}, ion-item`)].filter(
    (el) =>
      (el.matches(BUTTONS) || isItemButton(el)) &&
      isSeen(el) &&
      el.disabled !== true &&
      nameOf(el) !== '' &&
      ![BUTTONS, ROWS, '.combo'].some((around) => inside(el, around, layer)) &&
      !inField(el, layer) &&
      !isBarNoise(el, layer),
  );
}

/** The words of `node` a person sees, but those of its controls, rows, notices and bar, and those that name a field. */
function wordsIn(node: Node, words: string[], captions: Set<Element>): string[] {
  for (const child of node.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) words.push(child.textContent ?? '');
    else if (child instanceof Element && !child.matches(NOT_TEXT) && !captions.has(child) && isSeen(child)) wordsIn(child, words, captions);
  }
  return words;
}

function textOf(layer: HTMLElement): string {
  const captions = new Set(fieldsIn(layer).flatMap((field) => captionOf(field) ?? []));
  const text = clean(wordsIn(layer, [], captions).join(' '));
  return text.length > MAX_TEXT ? `… ${text.slice(-MAX_TEXT)}` : text;
}

const rowText = (row: Element): string =>
  [...row.children].map((cell) => clean((cell as HTMLElement).innerText)).filter(Boolean).join(' | ').slice(0, MAX_ROW_TEXT);

function titleOf(layer: HTMLElement): string {
  // The app's bar writes its whole title, the app and its section apart, as the title's tooltip.
  const title = layer.querySelector('ion-title');
  const by = layer.getAttribute('aria-labelledby');
  return (
    clean(title?.getAttribute('title')) ||
    clean(title?.textContent) ||
    clean(layer.getAttribute('aria-label')) ||
    clean(by ? document.getElementById(by)?.textContent : '')
  );
}

class Numbering {
  readonly numbered = new Map<number, Numbered>();

  constructor(public next: number) {}

  add(el: HTMLElement, value?: FieldValue): number {
    this.numbered.set(this.next, { el, value });
    return this.next++;
  }
}

interface Placed<T> {
  form: Element | null;
  reading: T;
}

function placedFields(layer: HTMLElement, numbering: Numbering): Placed<NumberedField>[] {
  return fieldsIn(layer).map((el) => {
    const field = describeField(el);
    return { form: el.closest('form'), reading: { n: numbering.add(el, field.value), ...field } };
  });
}

function placedButtons(layer: HTMLElement, numbering: Numbering, openedBy?: Element): Placed<ButtonReading>[] {
  return buttonsIn(layer).map((el) => ({
    form: el.closest('form'),
    reading: { n: numbering.add(el), label: nameOf(el), ...(mayPress(el, openedBy) ? {} : { person: true as const }) },
  }));
}

function grouped(fields: Placed<NumberedField>[], buttons: Placed<ButtonReading>[]): Pick<ScreenReading, 'forms' | 'fields' | 'buttons'> {
  const outside = <T>(placed: Placed<T>[]) => placed.filter(({ form }) => form === null).map(({ reading }) => reading);
  const forms = [...new Set(fields.map(({ form }) => form))].flatMap((form) =>
    form === null
      ? []
      : [{ fields: fields.filter((one) => one.form === form).map(({ reading }) => reading), buttons: buttons.filter((one) => one.form === form).map(({ reading }) => reading) }],
  );
  const loose = outside(fields);
  return { ...(forms.length ? { forms } : {}), ...(loose.length ? { fields: loose } : {}), buttons: outside(buttons) };
}

function rowsOf(layer: HTMLElement, numbering: Numbering): Pick<ScreenReading, 'rows' | 'rows_total'> {
  const rows = [...layer.querySelectorAll<HTMLElement>(ROWS)].filter(isSeen);
  if (!rows.length) return {};
  const read = rows.slice(0, MAX_ROWS).map((row) => ({ n: numbering.add(row), text: rowText(row) }));
  return { rows: read, ...(rows.length > read.length ? { rows_total: rows.length } : {}) };
}

/** Reads `layer`, the window on top or the page shown at `route`, numbering its controls from `from` on; `openedBy` is
 *  the control the assistant pressed to open that window. */
export function readScreen(layer: HTMLElement, { route, from, openedBy }: { route: string; from: number; openedBy?: Element }): Reading {
  const numbering = new Numbering(from);
  const controls = grouped(placedFields(layer, numbering), placedButtons(layer, numbering, openedBy));
  const notices = [...new Set([...layer.querySelectorAll<HTMLElement>(NOTICES)].filter(isSeen).map((el) => clean(el.innerText)))].filter(Boolean);
  const text = textOf(layer);
  const screen: ScreenReading = {
    route,
    title: titleOf(layer),
    ...(layer.matches('.ion-page') ? {} : { window: true as const }),
    ...(notices.length ? { notices } : {}),
    ...controls,
    ...rowsOf(layer, numbering),
    ...(text ? { text } : {}),
  };
  return { screen: fitted(screen), numbered: numbering.numbered, next: numbering.next };
}
