// What the guardrail over a window's main button reads (frontend/silent-buttons.test.ts): the windows, the sheets of the
// till and the pages whose button is off, and the fields a window says are missing without anything in it that marks
// them.
import { dirname, join } from 'node:path';

import { bound, readWhole, type Reader, walk, windows } from './form-modal-field-names';
import { inFull, onlyRuns, saysWhy } from './held-by';

type Element = Parameters<Parameters<typeof walk>[1]>[0];

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function elementsOf(nodes: Parameters<typeof walk>[0], wanted: (element: Element) => boolean): Element[] {
  const found: Element[] = [];
  walk(nodes, (element) => {
    if (wanted(element)) found.push(element);
  });
  return found;
}

/** The windows, by the slot their main buttons go in: a form's dialog, a sheet of the till and a paper's window. */
const FOOTS: Readonly<Record<string, string>> = { FormModal: 'footer', PosSheet: 'foot', PaperModal: 'footer' };

const isWindow = (element: Element): boolean => element.tag in FOOTS;
const isFootOf =
  (window: Element) =>
  (element: Element): boolean =>
    element.tag === 'template' && element.props.some((p) => p.type === 7 && p.name === 'slot' && p.arg?.content === FOOTS[window.tag]);
/** A button as a template writes it, also the main button of a till sheet (PosSheetConfirm). */
const BUTTONS = new Set(['ion-button', 'IonButton', 'button', 'PosSheetConfirm']);
const isButton = (element: Element): boolean => BUTTONS.has(element.tag);
const submits = (element: Element): boolean => element.props.some((p) => p.type === 6 && p.name === 'type' && p.value?.content === 'submit');
const heldBy = (button: Element): string[] => [bound(button, 'disabled') ?? ''].filter(Boolean);
/** A button whose reason is only its title, which a finger never sees: `:title="blocked ? why : undefined"`. */
const titledOnly = (button: Element): boolean => heldBy(button).some((held) => saysWhy(held, bound(button, 'title')));
const isPage = (file: string): boolean => /(?:^|\/)pages\//.test(file);

/** A text left blank, as the pages ask for it (`!name.trim()`, `name.value.trim().length > 0`). */
const BLANK = /\.trim\(\)/;

const marksMissing = (script: string): boolean => /\buseMissingFields\(/.test(script);

const reasons = (file: string, script: string, held: readonly string[]): string[] =>
  held.filter((why) => why && !onlyRuns(why, script)).map((why) => `${file}#${inFull(why, script)}`);

/** The buttons off in the components a page has its form sent from (`<PublicBookingSubmit @submit="book" />`). */
function sentFrom(file: string, page: NonNullable<ReturnType<typeof readWhole>>['template'], readFile: Reader): string[] {
  const sends = (element: Element): boolean => element.props.some((p) => p.type === 7 && p.name === 'on' && p.arg?.content === 'submit');
  return elementsOf(page.nodes, (element) => element.tag in page.imports && sends(element)).flatMap(({ tag }) => {
    const part = join(dirname(file), page.imports[tag]);
    const whole = readWhole(part, readFile);
    return whole ? reasons(part, whole.script, elementsOf(whole.template.nodes, isButton).flatMap(heldBy)) : [];
  });
}

/** What turns off the buttons outside a window: every one of a page, the one that submits a form, any of a page that
 *  marks what is missing (`useMissingFields`) and, wherever it is, one off for a text left blank. */
function heldInThePage(nodes: Parameters<typeof walk>[0], script: string, page: boolean): string[] {
  const inWindows = new Set(elementsOf(nodes, isWindow).flatMap((window) => elementsOf(window.children, isButton)));
  return elementsOf(nodes, (element) => isButton(element) && !inWindows.has(element)).flatMap((button) =>
    heldBy(button).filter((held) => page || marksMissing(script) || submits(button) || BLANK.test(inFull(held, script))),
  );
}

/** Every main button at `file` that is off for more than something running, as `<file>#<what turns it off>`, with what
 *  its names work out, and every button anywhere whose reason is only its title. A `submit-hint` does not excuse it:
 *  the hint may be empty while the button is off. */
export function silentButtons(file: string, readFile: Reader): string[] {
  const whole = readWhole(file, readFile);
  if (!whole) return [];
  const { nodes } = whole.template;
  const inItsPart = marksMissing(whole.script) ? sentFrom(file, whole.template, readFile) : [];
  const inTheWindows = elementsOf(nodes, isWindow).flatMap((window) => [
    bound(window, 'submit-disabled') ?? '',
    ...elementsOf(window.children, isFootOf(window)).flatMap((foot) => elementsOf(foot.children, isButton).flatMap(heldBy)),
  ]);
  const titled = elementsOf(nodes, (element) => isButton(element) && titledOnly(element)).flatMap(heldBy);
  const held = [...inTheWindows, ...heldInThePage(nodes, whole.script, isPage(file)), ...titled];
  return [...new Set([...reasons(file, whole.script, held), ...inItsPart])];
}

/** The text of the first balanced `{…}` of `text` from `at`, without its braces, and where it ends. */
function braces(text: string, at: number): { inside: string; end: number } {
  let depth = 0;
  for (let i = at; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}' && --depth === 0) return { inside: text.slice(at + 1, i), end: i + 1 };
  }
  return { inside: '', end: text.length };
}

/** The plain keys of an object literal's text, at its first level (`{ name: form.name, date }` → name, date). */
function keysOf(literal: string): string[] {
  let depth = 0;
  let flat = '';
  for (const char of literal) {
    if ('({['.includes(char)) depth++;
    if (depth === 0) flat += char;
    if (')}]'.includes(char)) depth--;
  }
  return flat.split(',').flatMap((part) => /^\s*(\w+)\s*(?::|$)/.exec(part)?.[1] ?? []);
}

/** The fields each `missingOf({ … }, { … })` of `text` names, but those it has words of its own for: FormModal says these
 *  on top when no field does. */
export function missingNames(text: string): string[] {
  return [...text.matchAll(/\bmissingOf\(\s*\{/g)].flatMap((call) => {
    const values = braces(text, call.index + call[0].length - 1);
    const next = /^\s*,\s*\{/.exec(text.slice(values.end));
    const worded = next ? keysOf(braces(text, values.end + next[0].length - 1).inside) : [];
    return keysOf(values.inside).filter((key) => !worded.includes(key));
  });
}

const IONIC_FIELD = /^ion-(?:input|textarea|select)$/;

/** Whether `element` shows under itself what the refusal says of `key`: Ionic only paints it on a field marked invalid. */
function marks(element: Element, refusal: string, key: string): boolean {
  const shown = bound(element, 'error-text');
  if (shown === undefined || !new RegExp(`\\b${refusal}\\b.*\\b${escapeRegExp(key)}\\b`, 's').test(shown)) return false;
  return !IONIC_FIELD.test(element.tag) || new RegExp(`invalid.*\\b${escapeRegExp(key)}\\b`, 's').test(bound(element, 'class') ?? '');
}

/** Every field a window at `file` says is missing that nothing in it would mark, as `<file>#<field>`. A refusal handed
 *  whole to a component (`:errors="fieldErrors"`) is that component's to mark. */
export function unmarkedMissing(file: string, source: string, readFile: Reader): string[] {
  const names = missingNames(source);
  const whole = names.length ? readWhole(file, readFile) : undefined;
  if (!whole) return [];
  const reaches = windows(whole.template.nodes);
  if (!reaches.length) return []; // A page's own form (`useMissingFields`): its tests say how it marks them.
  const isMarked = (key: string): boolean =>
    reaches.some(({ refusal, nodes }) => {
      const handedOn = new RegExp(`^${refusal}$`);
      const apart = new RegExp(`\\{\\{[^}]*\\b${refusal}\\.${escapeRegExp(key)}\\b`);
      return (
        apart.test(source) ||
        elementsOf(nodes, (element) => marks(element, refusal, key) || handedOn.test(bound(element, 'errors') ?? bound(element, 'field-errors') ?? '')).length > 0
      );
    });
  return [...new Set(names)].filter((key) => !isMarked(key)).map((key) => `${file}#${key}`);
}
