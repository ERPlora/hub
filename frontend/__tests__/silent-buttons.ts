// What the guardrail over a window's main button reads (frontend/silent-buttons.test.ts): the windows whose button is off
// without a word, and the fields a window says are missing without anything in it that marks them.
import { bound, readWhole, type Reader, walk, windows } from './form-modal-field-names';

type Element = Parameters<Parameters<typeof walk>[1]>[0];

const squeeze = (text: string): string => text.replace(/\s+/g, ' ').trim();
const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** What may hold any button back while something runs; it shows its own spinner. */
const RUNNING = /^(?:[\w.]*\b(?:pending|busy|saving|sending)(?:\.value)?)$/;

function elementsOf(nodes: Parameters<typeof walk>[0], wanted: (element: Element) => boolean): Element[] {
  const found: Element[] = [];
  walk(nodes, (element) => {
    if (wanted(element)) found.push(element);
  });
  return found;
}

const isFooter = (element: Element): boolean =>
  element.tag === 'template' && element.props.some((p) => p.type === 7 && p.name === 'slot' && p.arg?.content === 'footer');

/** Why each button of a window's own footer is off, when it is for more than something running. */
function heldInTheFooter(window: Element): string[] {
  return elementsOf(window.children, isFooter)
    .flatMap((footer) => elementsOf(footer.children, (element) => element.tag === 'ion-button'))
    .map((button) => squeeze(bound(button, 'disabled') ?? ''))
    .filter((held) => held.split('||').some((part) => part.trim() && !RUNNING.test(part.trim())));
}

/** Every window at `file` whose main button is off without saying why next to it, as `<file>#<what turns it off>`. */
export function silentButtons(file: string, readFile: Reader): string[] {
  const whole = readWhole(file, readFile);
  if (!whole) return [];
  return elementsOf(whole.template.nodes, (element) => element.tag === 'FormModal').flatMap((window) => {
    if (bound(window, 'submit-hint') !== undefined) return [];
    const held = bound(window, 'submit-disabled');
    return [...(held ? [squeeze(held)] : []), ...heldInTheFooter(window)].map((why) => `${file}#${why}`);
  });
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
