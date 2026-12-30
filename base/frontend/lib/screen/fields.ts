// The fields of a screen as a person reads them: label, kind, value, whether required, options and the error painted
// under each one.
import { FIELD_HOSTS, PAINTS_ITS_MESSAGE, shownMessageOf } from '../../../../packages/ui/src/components/FormModal/formFields';
import { isoOf } from './iso';
import { clean, isSeen } from './layer';

export type FieldKind = 'text' | 'number' | 'email' | 'phone' | 'long_text' | 'date' | 'time' | 'choice' | 'choices' | 'yes_no' | 'search' | 'search_choice';
export type FieldValue = string | boolean | string[];

export interface FieldReading {
  label: string;
  kind: FieldKind;
  value: FieldValue;
  required?: true;
  options?: string[];
  error?: string;
  read_only?: true;
  /** It acts as soon as it changes, outside a form with its own Save: the person changes it. */
  person?: true;
}

export type Field = HTMLElement & {
  value?: unknown;
  checked?: boolean;
  label?: unknown;
  placeholder?: unknown;
  required?: boolean;
  disabled?: boolean;
  readonly?: boolean;
  readOnly?: boolean;
  multiple?: boolean;
  type?: unknown;
  inputmode?: unknown;
  inputMode?: string;
  labels?: NodeListOf<HTMLLabelElement> | null;
};

export const IONIC = `${FIELD_HOSTS}, ion-segment, ion-searchbar`;
export const FIELDS = `${IONIC}, input, select, textarea`;
const UNREAD_TYPES = new Set(['password', 'hidden', 'file', 'submit', 'button', 'reset', 'image', 'radio']);
/** Controls a person changes with one tap, which a page may act on at once. */
const ACT_AT_ONCE = 'ion-toggle, ion-checkbox, ion-select, ion-segment, ion-radio-group, ion-range, select, input[type="checkbox"]';
const GROUPS = 'ion-segment, ion-radio-group';
const MAX_OPTIONS = 50;

const TAG_KINDS: Record<string, FieldKind> = {
  'ION-TEXTAREA': 'long_text',
  TEXTAREA: 'long_text',
  'ION-TOGGLE': 'yes_no',
  'ION-CHECKBOX': 'yes_no',
  'ION-SEGMENT': 'choice',
  'ION-RADIO-GROUP': 'choice',
  'ION-SEARCHBAR': 'search',
  'ION-RANGE': 'number',
  SELECT: 'choice',
};
const TYPE_KINDS: Record<string, FieldKind> = { number: 'number', email: 'email', tel: 'phone', search: 'search', checkbox: 'yes_no' };
/** A text box that opens the keyboard of digits takes a number (DecimalInput, MoneyInput). */
const NUMERIC_MODES: Record<string, FieldKind> = { numeric: 'number', decimal: 'number' };
const OPTIONS: Record<string, string> = { 'ION-SELECT': 'ion-select-option', 'ION-SEGMENT': 'ion-segment-button', 'ION-RADIO-GROUP': 'ion-radio', SELECT: 'option' };

/** The app's tab bars (AppPage's and ViewTabs) switch the view: their buttons are tabs, not a field. */
export const TAB_BARS = 'ion-segment.tabbar, ion-segment.view-tabs';
const SAVES = '.ep-form-modal__submit, button, ion-button, input';
const MAX_CAPTION = 60;

/** Inside a form with its own Save (FormModal's, a settings page's): a change waits for it. */
export function inSavingForm(el: Element): boolean {
  const form = el.closest('form');
  return !!form && [...form.querySelectorAll<Field>(SAVES)].some((one) => one.type === 'submit' || one.matches('.ep-form-modal__submit'));
}

const isField = (el: Field): boolean =>
  isSeen(el) && !UNREAD_TYPES.has(String(el.type)) && !el.parentElement?.closest(IONIC) && !el.matches(TAB_BARS);

export function fieldsIn(layer: HTMLElement): Field[] {
  return [...layer.querySelectorAll<Field>(FIELDS)].filter(isField);
}

export function kindOf(el: Field): FieldKind {
  if (el.closest('.combo')) return 'search_choice';
  const picker = el.closest('.ep-picker-field');
  if (picker) return picker.querySelector('.ep-picker-field__popover--time') ? 'time' : 'date';
  if (el.matches('ion-select')) return el.multiple ? 'choices' : 'choice';
  return TAG_KINDS[el.tagName] ?? TYPE_KINDS[String(el.type)] ?? NUMERIC_MODES[String(el.inputmode ?? el.inputMode)] ?? 'text';
}

export function optionsOf(el: Field): { label: string; value: unknown }[] {
  const tag = OPTIONS[el.tagName];
  return tag ? [...el.querySelectorAll<Field>(tag)].map((option) => ({ label: clean(option.textContent), value: option.value })) : [];
}

const asList = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

export function valueOf(el: Field): FieldValue {
  const kind = kindOf(el);
  if (kind === 'yes_no') return el.checked === true;
  const options = optionsOf(el);
  if (kind === 'choices') return options.filter(({ value }) => asList(el.value).includes(value)).map(({ label }) => label);
  if (options.length) return options.find(({ value }) => value === el.value)?.label ?? '';
  const written = el.value === null || el.value === undefined ? '' : String(el.value);
  return kind === 'date' || kind === 'time' ? isoOf(kind, written) : written;
}

const text = (value: unknown): string => (typeof value === 'string' ? clean(value) : '');

/** The accessible name Ionic moved from the host to the control inside it. */
function innerName(el: Element): string {
  const inner = el.shadowRoot?.querySelector('[aria-label]') ?? el.querySelector('input[aria-label], textarea[aria-label]');
  return clean(inner?.getAttribute('aria-label'));
}

/** The short words written right before a group of options with no name of its own, which say what it is. */
export function captionOf(el: Element): Element | null {
  const before = el.previousElementSibling;
  const words = clean(before?.textContent);
  return before && el.matches(GROUPS) && words && words.length <= MAX_CAPTION && !before.matches(FIELDS) && !before.querySelector(FIELDS) ? before : null;
}

function groupName(el: Element): string {
  const by = el.getAttribute('aria-labelledby');
  return clean(el.getAttribute('aria-label')) || clean(by ? document.getElementById(by)?.textContent : '') || clean(captionOf(el)?.textContent);
}

function ownWords(el: Field): string {
  if (el.matches(GROUPS)) return groupName(el);
  if (el.matches('ion-toggle, ion-checkbox')) return clean(el.textContent) || clean(el.getAttribute('aria-label'));
  return (
    text(el.label) ||
    clean(el.querySelector(':scope > [slot="label"]')?.textContent) ||
    clean(el.getAttribute('aria-label')) ||
    innerName(el) ||
    clean(el.labels?.[0]?.textContent) ||
    text(el.placeholder)
  );
}

/** What a person calls the field, with the group it belongs to; a trailing `*` says it is required. */
function labelOf(el: Field): { label: string; starred: boolean } {
  const own = ownWords(el);
  const group = clean(el.closest('fieldset')?.querySelector('legend')?.textContent);
  const words = group && own && own !== group ? `${group}: ${own}` : own || group;
  const starred = words.endsWith('*');
  return { label: starred ? clean(words.slice(0, -1)) : words, starred };
}

const errorOf = (el: Field): string | null => (el.matches(PAINTS_ITS_MESSAGE) ? shownMessageOf(el) : null);

function isReadOnly(el: Field, kind: FieldKind): boolean {
  // A date or time field is read-only to the keyboard only: its picker writes it.
  const typed = (el.readonly === true || el.readOnly === true) && kind !== 'date' && kind !== 'time';
  return el.disabled === true || typed;
}

export function describeField(el: Field): FieldReading {
  const kind = kindOf(el);
  const { label, starred } = labelOf(el);
  const options = optionsOf(el).map((option) => option.label);
  const error = errorOf(el);
  const readOnly = isReadOnly(el, kind);
  return {
    label,
    kind,
    value: valueOf(el),
    ...(starred || el.required === true ? { required: true as const } : {}),
    ...(options.length ? { options: options.slice(0, MAX_OPTIONS) } : {}),
    ...(error ? { error } : {}),
    ...(readOnly ? { read_only: true as const } : {}),
    ...(!readOnly && el.matches(ACT_AT_ONCE) && !inSavingForm(el) ? { person: true as const } : {}),
  };
}
