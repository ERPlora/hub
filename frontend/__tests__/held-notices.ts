// What the guardrail over the notices a form paints by itself reads (frontend/form-modal-field-names.test.ts): a red notice
// of a window, a sheet or any form a person types in (an `InlineFeedback` in danger, a `role="alert"`, a text of the
// form's error class) that says why the last try was refused, painted from a command's error, a ref the form keeps or a
// prop its page hands it, that nothing takes away when the person changes something. What was typed may be just what the
// notice was about («No more than the 3 left»), so left there it says that what is right now is still wrong. FormModal's
// own notice, and one painted while `showsError` of useRefusal or useFormRefusal says so, go with the first change.
import { bound, hubFile, readWhole, type Reader, SOURCES, walk } from './form-modal-field-names';
import { CHANGES, reads, writtenOnAChange } from './held-reasons';
import { keptRefs } from './kept-refs';

const WHY = 'which stays after what was typed is corrected: paint it while showsError of useFormRefusal (or useRefusal) says so';
/** A window or a sheet: what it asks may be answered by taps alone, with no field that says a change. */
const WINDOWS = new Set(['FormModal', 'ion-modal', 'PosSheet', 'SheetModal']);
/** The names a reason is kept or handed under. */
const REASON = /(?:error|failure|refus|problem)/i;
const HANDED = /^(?:error|failure|refusal|refused|problem)$/;
const [INTERPOLATION, ATTRIBUTE, DIRECTIVE] = [5, 6, 7];

type Nodes = NonNullable<ReturnType<typeof readWhole>>['template']['nodes'];
type Element = Parameters<typeof bound>[0];

type Prop = Element['props'][number];
type Directive = Extract<Prop, { arg?: unknown }>;
type Attribute = Exclude<Prop, Directive>;

const directives = (element: Element): Directive[] => element.props.filter((p): p is Directive => p.type === DIRECTIVE);
const plain = (element: Element, name: string): string =>
  element.props.flatMap((p) => (p.type === ATTRIBUTE && p.name === name ? [(p as Attribute).value?.content ?? ''] : [])).join(' ');
const directive = (element: Element, name: string): string =>
  directives(element).flatMap((p) => (p.name === name ? [p.exp?.content ?? ''] : [])).join(' ');

/** Whether the form is a window or a sheet. */
function isWindow(nodes: Nodes): boolean {
  let found = false;
  walk(nodes, (element) => (found ||= WINDOWS.has(element.tag)));
  return found;
}

/** Whether the person answers something in the form: a window, a field, or a part of the form that says its change. */
function asksSomething(nodes: Nodes): boolean {
  let asks = isWindow(nodes);
  walk(nodes, (element) => {
    for (const p of directives(element)) {
      if (p.arg?.content?.endsWith('open')) continue;
      if (p.name === 'model' || (p.name === 'on' && CHANGES.test(p.arg?.content ?? ''))) asks = true;
    }
  });
  return asks;
}

export const isNotice = (element: Element): boolean =>
  (element.tag === 'InlineFeedback' && (plain(element, 'tone') === 'danger' || /danger/.test(bound(element, 'tone') ?? ''))) ||
  plain(element, 'role') === 'alert' ||
  /error|danger/.test(plain(element, 'class'));

/** Everything `element` says: its heading and what is interpolated in it. */
function wordsOf(element: Element): string {
  const said = [bound(element, 'heading') ?? ''];
  const visit = (nodes: Nodes): void => {
    for (const node of nodes) {
      if (node.type === INTERPOLATION) said.push((node as unknown as { content: { content?: string } }).content.content ?? '');
      else if ('props' in node) visit(node.children);
    }
  };
  visit(element.children);
  return said.join(' ; ');
}

/** The errors of the commands `script` runs: `save.error`, the one of a command it picks among them (`computed(() => (isGroups
 *  ? setGroups : setTags))`), or the name it takes one apart under. */
function commandErrors(script: string): string[] {
  const commands = [...script.matchAll(/\bconst\s+([\w$]+)\s*=\s*useCommand\b/g)].map(([, name]) => name);
  const picked = [...script.matchAll(/\bconst\s+([\w$]+)\s*=\s*computed\(\(\)\s*=>\s*\(?[^;\n]*\?\s*([\w$]+)\s*:\s*([\w$]+)\)?\)/g)]
    .filter(([, , one, other]) => commands.includes(one) && commands.includes(other))
    .map(([, name]) => `${name}.value`);
  const whole = [...commands, ...picked].map((name) => `${name}.error`);
  const apart = [...script.matchAll(/\bconst\s*\{([^}]*)\}\s*=\s*useCommand\b/g)].flatMap(([, names]) => {
    const taken = /\berror\b(?:\s*:\s*([\w$]+))?/.exec(names);
    return taken ? [taken[1] ?? 'error'] : [];
  });
  return [...whole, ...apart];
}

/** The props of the component that hand it the reason of a whole try, by the names it reads them; one named after a field
 *  (`customerError`) or their list (`errors`) is judged where that field is painted. */
function handedReasons(script: string): string[] {
  return declaredProps(script).flatMap((name) => (HANDED.test(name) ? [name, `props.${name}`] : []));
}

/** The props a component declares (`defineProps<{ failure: …; testid: string }>()`), by name. */
export function declaredProps(script: string): string[] {
  const declared = /\bdefineProps<\{([\s\S]*?)\}>\s*\(/.exec(script)?.[1] ?? '';
  return [...declared.matchAll(/(?:^|[;{\n])\s*([\w$]+)\??\s*:/g)].map(([, name]) => name);
}

/** The names a component at `path` reads the reason of a whole try by: a ref it keeps, a command's error, a prop its page hands it. */
export function reasonsAt(path: string, script: string, readFile: Reader): Set<string> {
  const kept = [...keptRefs(path, script, readFile)].filter((name) => REASON.test(name));
  return new Set([...kept, ...commandErrors(script), ...handedReasons(script)]);
}

/** Every name `element` is painted from: what it says and what it shows up for. */
export const namesSaidBy = (element: Element, script: string): Set<string> =>
  reads(`${directive(element, 'if')} ; ${wordsOf(element)}`, script, new Set());

export const whileItHasSomethingToSay = (names: ReadonlySet<string>): boolean => [...names].some((name) => /(?:^|\.)showsError$/.test(name));

/** Each notice of the form at `path` that nothing takes away once something is changed, as `<file>:<line>: …`. */
export function heldNotices(path: string, readFile: Reader): string[] {
  const whole = readWhole(path, readFile);
  if (!whole || !asksSomething(whole.template.nodes)) return [];
  const { template, script } = whole;
  const handed = handedReasons(script);
  const held = reasonsAt(path, script, readFile);
  if (held.size === 0) return [];
  const changed = writtenOnAChange(script, template.nodes, held);
  const inWindow = isWindow(template.nodes);
  const found: string[] = [];
  walk(template.nodes, (element) => {
    if (!isNotice(element)) return;
    // A part of a form paints under its field the reason it is handed; as a whole notice, it is an InlineFeedback.
    const ofItsField = !inWindow && element.tag !== 'InlineFeedback';
    const names = namesSaidBy(element, script);
    const from = [...held].filter((name) => names.has(name) && !changed.has(name) && !(ofItsField && handed.includes(name)));
    if (from.length === 0 || whileItHasSomethingToSay(names)) return;
    found.push(`${path}:${element.loc.start.line}: <${element.tag}> says ${from.join(', ')}, ${WHY}`);
  });
  return found;
}

/** Every such notice in the hub. */
export const heldNoticesInTheHub = (): string[] => [...SOURCES.keys()].flatMap((file) => heldNotices(file, hubFile));
