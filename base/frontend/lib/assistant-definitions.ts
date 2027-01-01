// The TypeScript types of an app's operations, as the assistant of the browser reads them: the file
// `pnpm build:definitions` leaves for each app, loaded when the model asks for it.
import { type Meant, operationsSaid, spelledOut } from './assistant-index';
import { fromChat } from './assistant-not-from-chat';

/** Each file of definitions by its path, loaded when called. */
export type DefinitionFiles = Record<string, () => Promise<string>>;

export const DEFINITION_FILES: DefinitionFiles = import.meta.glob<string>('../../../frontend/definitions/*.d.ts', {
  query: '?raw',
  import: 'default',
});

/** The most characters of definitions told at once. */
export const MAX_DEFINITIONS_CHARS = 32_000;

const OPERATION = /^ {2}'([\w.]+)': .*$/gm;
/** The start of a type at the top of the file, with the comment on it; a type of several objects has other lines there. */
const DECLARATION = /^(?:\/\*\*(?:(?!\*\/)[\s\S])*\*\/\n)?(?:declare )?(?:interface|type|const) ([\w$]+)/gm;
const COMMENT_OR_TEXT = /\/\*[\s\S]*?\*\/|'[^']*'|"[^"]*"/g;

/** The types of the file by their names, each with its comment; a name declared twice, which TypeScript merges, keeps both. */
function declarationsOf(text: string): Map<string, string> {
  const starts = [...text.matchAll(DECLARATION)];
  const declarations = new Map<string, string>();
  starts.forEach((start, at) => {
    declarations.set(start[1], (declarations.get(start[1]) ?? '') + text.slice(start.index, starts[at + 1]?.index));
  });
  return declarations;
}

/** The types `text` uses, and the ones those use, in the order of the file. */
function usedBy(text: string, declarations: Map<string, string>): string[] {
  const used = new Set<string>();
  const pending = [text];
  for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
    for (const [name] of next.replace(COMMENT_OR_TEXT, '').matchAll(/[\w$]+/g)) {
      const declaration = declarations.get(name);
      if (declaration === undefined || used.has(name)) continue;
      used.add(name);
      pending.push(declaration);
    }
  }
  return [...declarations].filter(([name]) => used.has(name)).map(([, declaration]) => declaration);
}

/** The file without the operations never done from the chat. */
const toldIn = (text: string): string => text.replace(new RegExp(`${OPERATION.source}\\n?`, 'gm'), (line: string, name: string) => (fromChat([{ name }]).length ? line : ''));

function operationsBlock(lines: readonly string[]): string {
  return `export interface Operations {\n${lines.join('\n')}\n}\n`;
}

function noteOf({ name, operations }: Meant & { name: string }): string {
  if (operations.length === 0) return `// Not an operation of this app: ${name}\n`;
  return `// "${name}" may be ${operations.join(', ')}: name one of them.\n`;
}

/** The lines of the operations of `app` the names said mean, and a note on each name that is none or may be several. */
function namedIn(app: string, said: readonly string[], lines: Map<string, string>) {
  const names = [...lines.keys()];
  const meant = said.flatMap(spelledOut).map((name) => ({ ...operationsSaid(app, name, names), name: name.replace(/!$/, '') }));
  const found = new Set(meant.flatMap(({ operations, ambiguous }) => (ambiguous ? [] : operations)));
  const notes = meant.filter(({ operations, ambiguous }) => ambiguous || operations.length === 0).map(noteOf);
  return { asked: [...found].map((name) => lines.get(name) ?? ''), notes: notes.join('') };
}

/** The definitions of `app`, or only what `operations` use; too long to tell whole, its operations without the types. */
export async function definitionsOf(app: string, operations: readonly string[] = [], files = DEFINITION_FILES): Promise<string> {
  const paths = Object.keys(files);
  if (paths.length === 0) throw new Error('The definitions of the operations are not built here: run `uv run pnpm build:definitions`.');
  const path = paths.find((file) => file.split('/').at(-1) === `${app}.d.ts`);
  if (!path) throw new Error(`There are no definitions of the app "${app}".`);
  const text = toldIn(await files[path]());
  const lines = new Map([...text.matchAll(OPERATION)].map(([line, name]) => [name, line]));
  if (operations.length === 0) {
    if (text.length <= MAX_DEFINITIONS_CHARS) return text;
    return `// Too long to tell whole: name the operations you need to read their types.\n${operationsBlock([...lines.values()])}`;
  }
  const { asked, notes } = namedIn(app, operations, lines);
  if (asked.length === 0) return `${notes}// Its operations, to name the ones you need:\n${operationsBlock([...lines.values()])}`;
  return notes + operationsBlock(asked) + usedBy(asked.join('\n'), declarationsOf(text)).join('');
}
