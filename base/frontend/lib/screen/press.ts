// What the assistant may press: what only opens, moves or closes. Saving, sending, charging, deleting, and any button
// it does not recognise, are the person's.
import { TAB_BARS } from './fields';
import { clean, settled, topLayer, until, wordsOf } from './layer';

export type Pressable = HTMLElement & { type?: unknown; color?: unknown; disabled?: boolean; href?: unknown };

/** It saves the form it is in, or says itself it is consequential. */
const SAVES_OR_WARNS = '.ep-form-modal__submit, [download]';
/** A tab of the app, a row that opens its record, a disclosure, Back. A segment's option elsewhere may act at once. */
const MOVES = `${TAB_BARS.split(', ').map((bar) => `${bar} ion-segment-button`).join(', ')}, [role="tab"]:not(ion-segment-button), ion-tab-button, .data-table__row--clickable, summary, ion-back-button`;
const LINKS = 'a[href], ion-item[href], ion-button[href]';
const OPENING_WORDS = new Set(['add', 'new', 'edit', 'view', 'show', 'more', 'filter', 'filters', 'search', 'añadir', 'nuevo', 'nueva', 'editar', 'ver', 'mostrar', 'más', 'filtrar', 'filtros', 'buscar']);
const CLOSING_NAMES = new Set(['close', 'cancel', 'back', 'cerrar', 'cancelar', 'volver', 'atrás']);
/** What opens a screen or a window may take this long to show it. */
const OPENING_MS = 2500;

/** The name Ionic moved from the host to its native button, which a screen reader meets. */
const innerName = (el: Element): string => clean(el.shadowRoot?.querySelector('button, a')?.getAttribute('aria-label'));

/** What a person calls the button: its accessible name, its tooltip or its words. */
export function nameOf(el: Element): string {
  return clean(el.getAttribute('aria-label')) || innerName(el) || clean(el.getAttribute('title')) || wordsOf(el);
}

const isNever = (el: Pressable): boolean => el.disabled === true || el.type === 'submit' || el.color === 'danger' || el.matches(SAVES_OR_WARNS);

function isInnerLink(el: Pressable): boolean {
  const href = el.getAttribute('href') ?? (typeof el.href === 'string' ? el.href : '');
  return el.matches(LINKS) && href.startsWith('/') && !href.startsWith('//');
}

const unfolds = (el: Element): boolean => el.hasAttribute('aria-expanded') || !!el.shadowRoot?.querySelector('[aria-expanded]');

/** Its name says it adds, opens, edits, shows or closes. */
export function opensByName(el: Element): boolean {
  const name = nameOf(el).toLowerCase();
  const first = name.split(' ')[0].replace(/^[^\p{L}]+/u, '');
  return OPENING_WORDS.has(first) || CLOSING_NAMES.has(name);
}

export function mayPress(el: Pressable): boolean {
  if (isNever(el)) return false;
  return el.matches(MOVES) || isInnerLink(el) || unfolds(el) || opensByName(el);
}

/** What tells that the control acted on the screen in view: it unfolded, it is selected, its disclosure opened or it
 *  is gone. */
const stateOf = (el: HTMLElement): string =>
  [el.isConnected, el.getAttribute('aria-expanded'), el.getAttribute('aria-selected'), el.closest('details')?.open].join();

/** Presses `el` as a person does and waits for what it opens, another window or page, or for the control itself to act
 *  on the screen in view: a screen not loaded yet changes nothing for a while. */
export async function press(el: HTMLElement): Promise<void> {
  const before = topLayer();
  const was = stateOf(el);
  el.click();
  await until(() => topLayer() !== before || stateOf(el) !== was, OPENING_MS);
  await settled();
}
