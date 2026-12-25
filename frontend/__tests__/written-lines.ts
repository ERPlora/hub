// What the guardrail over the texts written in several lines reads (frontend/written-lines.test.ts): the fields the hub
// writes in a box of several lines, and the places of its screens that paint one in an element that joins its lines.
import { readdirSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';

import { parse } from 'vue/compiler-sfc';

import { frontendFiles, HUB_DIR } from './frontend-files';

/** Gives a file of the hub by its path, nothing when there is none. */
export type Reader = (path: string) => string | undefined;

interface Prop {
  type: number;
  name: string;
  arg?: { content?: string };
  exp?: { content?: string };
  value?: { content?: string };
}
interface Node {
  type: number;
  tag?: string;
  children?: Node[];
  content?: { content?: string };
  props?: Prop[];
}

const INTERPOLATION = 5;
const ATTRIBUTE = 6;
const DIRECTIVE = 7;

/** The shared class (base/frontend/written-lines.css). */
const SHARED = 'written-lines';
/** Names too common to tell what they hold: most texts and values of a screen are nobody's paragraph. */
const TOO_COMMON = new Set(['text', 'value', 'label', 'body', 'code', 'model', 'typed']);
/** What the server says of what went wrong (`error_message`, `failure.reason`): one sentence of its own, nobody's text. */
const SERVER_SAYS = /\b(?:error_message|failure|unsent|outcome)\b/;

const hubFile: Reader = (path) => {
  try {
    return readFileSync(join(HUB_DIR, path), 'utf8');
  } catch {
    return undefined;
  }
};

/** Every component of base and of the apps. */
export const screens = (): string[] => frontendFiles().filter((file) => file.endsWith('.vue') && !file.includes('__tests__/'));

/** Every element and text of `nodes`, each with the elements around it, the nearest first. */
function walk(nodes: Node[], visit: (node: Node, around: Node[]) => void, around: Node[] = []): void {
  for (const node of nodes) {
    visit(node, around);
    walk(node.children ?? [], visit, [node, ...around]);
  }
}

const templateOf = (source: string): Node[] => (parse(source).descriptor.template?.ast?.children ?? []) as Node[];

/** The field a box of several lines writes: `v-model="form.notes"`, `:value="text(form.notes)"` → `notes`. */
function boxField(node: Node): string | undefined {
  if (node.tag !== 'ion-textarea' && node.tag !== 'textarea') return undefined;
  const bound = node.props?.find(
    ({ type, name, arg }) => type === DIRECTIVE && (name === 'model' || (name === 'bind' && ['value', 'model-value'].includes(arg?.content ?? ''))),
  );
  return /(\w+)(?:\.value)?\s*\)?$/.exec(bound?.exp?.content?.split('??')[0].trim() ?? '')?.[1];
}

/** The long texts of the models of base and of the apps. */
function modelFields(): string[] {
  const modules = ['base', 'apps'].flatMap((root) =>
    readdirSync(join(HUB_DIR, root), { recursive: true, encoding: 'utf8' }).map((file) => posix.join(root, file)),
  );
  return modules
    .filter((file) => /\/models(?:_\w+)?(?:\/\w+)?\.py$/.test(file))
    .flatMap((file) => [...(hubFile(file) ?? '').matchAll(/^ +(\w+) = models\.TextField\(/gm)].map(([, name]) => name));
}

/** The fields the hub writes in several lines, by name. */
export function multilineFields(): Set<string> {
  const fields = new Set(modelFields());
  for (const file of screens()) {
    walk(templateOf(hubFile(file) ?? ''), (node) => {
      const field = boxField(node);
      if (field) fields.add(field);
    });
  }
  return new Set([...fields].filter((name) => !TOO_COMMON.has(name)));
}

/** Whether `expression` gives one of `fields` of a record: not a message's key, nor a window's refusal by field. */
function givesField(expression: string, fields: ReadonlySet<string>): boolean {
  const code = expression.replace(/'[^']*'|"[^"]*"/g, "''");
  if (SERVER_SAYS.test(code)) return false;
  return [...code.matchAll(/(\w+)\)?\??\.(\w+)\b(?!\()/g)].some(([, owner, name]) => fields.has(name) && !/errors?$/i.test(owner));
}

/** A component as the scan reads it: where it is, what it paints, its script and the rules of its styles and stylesheets. */
interface Component {
  path: string;
  nodes: Node[];
  script: string;
  css: string;
}

function component(path: string, read: Reader): Component | undefined {
  const source = read(path);
  if (source === undefined) return undefined;
  const { descriptor } = parse(source);
  const script = [descriptor.script?.content, descriptor.scriptSetup?.content].filter(Boolean).join('\n');
  const sheets = [...script.matchAll(/import '(\.[^']+\.css)'/g)].map(([, sheet]) => read(posix.join(posix.dirname(path), sheet)) ?? '');
  return { path, nodes: templateOf(source), script, css: [...descriptor.styles.map((style) => style.content), ...sheets].join('\n') };
}

const classesOf = (node: Node): string[] =>
  (node.props ?? []).filter(({ type, name }) => type === ATTRIBUTE && name === 'class').flatMap(({ value }) => value?.content?.split(/\s+/) ?? []);

/** Whether one of `elements` keeps the lines written in it. */
function keepsLines(elements: Node[], css: string): boolean {
  return elements.some(
    (element) =>
      element.tag === 'pre' ||
      classesOf(element).some(
        (name) => name === SHARED || new RegExp(`\\.${name}(?![\\w-])[^{}]*\\{[^}]*white-space:\\s*(?:pre|break-spaces)`).test(css),
      ),
  );
}

/** Whether `{ nodes, css }` paints the variable `name` in an element that joins its lines. */
function joins({ nodes, css }: Component, name: string): boolean {
  let joined = false;
  walk(nodes, (node, around) => {
    if (node.type === INTERPOLATION && node.content?.content?.trim() === name && !keepsLines(around, css)) joined = true;
  });
  return joined;
}

const camel = (name: string): string => name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());

/** The props of `node`, a component of the hub, that take one of `fields` and are painted there with its lines joined. */
function joinedByChild(node: Node, parent: Component, { fields, read }: { fields: ReadonlySet<string>; read: Reader }): string[] {
  const from = new RegExp(`import ${node.tag} from '(\\.[^']+\\.vue)'`).exec(parent.script)?.[1];
  const child = from ? component(posix.join(posix.dirname(parent.path), from), read) : undefined;
  if (!child) return [];
  return (node.props ?? []).flatMap(({ type, name, arg, exp }) => {
    const given = type === DIRECTIVE && name === 'bind' && givesField(exp?.content ?? '', fields);
    return given && joins(child, camel(arg?.content ?? '')) ? [`<${node.tag} :${arg?.content}="${exp?.content}">`] : [];
  });
}

/** Whether the script hands one of `fields` to a row of label and value (`[t('x.note'), order.note]`). */
const inARow = (script: string, fields: ReadonlySet<string>): boolean =>
  [...script.matchAll(/\[\s*(?:'\w+',\s*)?t\([^()]*\),\s*([^[\]]+)\]/g)].some(([, value]) => givesField(value, fields));

/** Each place where the component at `path` paints one of `fields` with its lines joined, as `<path>: <what>`. */
export function joinedLines(path: string, fields: ReadonlySet<string>, read: Reader = hubFile): string[] {
  const whole = component(path, read);
  if (!whole) return [];
  const found: string[] = [];
  walk(whole.nodes, (node, around) => {
    const expression = node.content?.content?.trim() ?? '';
    if (node.type === INTERPOLATION && givesField(expression, fields) && !keepsLines(around, whole.css)) found.push(expression);
    if (/^[A-Z]/.test(node.tag ?? '') && !keepsLines([node, ...around], whole.css)) found.push(...joinedByChild(node, whole, { fields, read }));
  });
  if (inARow(whole.script, fields) && joins(whole, 'value')) found.push("a row's value");
  return found.map((what) => `${path}: ${what.replace(/\s+/g, ' ')}`);
}

/** Every such place in the hub. */
export function joinedLinesInTheHub(): string[] {
  const fields = multilineFields();
  return screens().flatMap((file) => joinedLines(file, fields));
}
