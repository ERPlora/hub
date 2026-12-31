// What a screen of Automations must never show a person: the name an operation or an event has inside the Hub
// («task.task.create», «sale.sale.completed»), the id of a step («s4») or of a record, a name in snake case («in_progress»), the name
// of a permission to call another system («http:https://…»), the path of a datum («input.by_customer», «secret.SHOP_TOKEN») or the values
// of a closed list, an action's or an event's, as they are kept («low, medium, high, urgent»; in a field of a form or after
// the words of a comparison or of an example, «high», «inbound», «invoice»), a yes or a no as it is kept («true») or a datum with
// parts written as code («{"name":…,"variables":[…]}», «[object Object]»). Each of them has its words. The tests of the screens and the browser walks of Automations share it, so a
// new screen or a new line that shows one fails, whatever the site.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The internal names of a business's catalog. */
export interface CatalogNames {
  operations: readonly string[];
  events: readonly string[];
  /** The values of each closed list an action takes or an event lists for one of its data, as they are kept. */
  choiceLists: readonly (readonly string[])[];
}

/** A name of three dotted parts, as operations and events are named; a host («api.example.com») is one too. */
const DOTTED = /(?<![\p{L}\p{N}_.])[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*){2}(?![\p{L}\p{N}_]|\.[\p{L}\p{N}])/gu;
/** Also with a capital letter, as a screen writes a name it has no word for («Steps.s1.name»). */
const DATA_PATH = /(?<![\p{L}\p{N}_.@/-])(?:[Ii]nput|[Ss]teps)(?:\.[A-Za-z_][A-Za-z0-9_]*)+/gu;
/** A secret named as a path; written between braces it is the way to write one, not a name on view. */
const SECRET_PATH = /(?<![\p{L}\p{N}_.@/{-])secret\.[A-Za-z_][A-Za-z0-9_]*/gu;
const STEP_ID = /(?<![\p{L}\p{N}_.-])s\d+(?![\p{L}\p{N}_])/gu;
const SNAKE = /(?<![\p{L}\p{N}_.@/-])[a-z][a-z0-9]*(?:_[a-z0-9]+)+(?![\p{L}\p{N}_@])/gu;
const CALL_GRANT = /http:https?:\/\//gu;
const RECORD_ID = /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/giu;
const YES_NO = /(?<![\p{L}\p{N}_.-])(?:true|false)(?![\p{L}\p{N}_])/gu;
/** A datum with parts written as code: JSON from its first brace to the end of its line, or what a browser writes for an
 *  object it is given as text. */
const RAW = /[{[]\s*"[^\n]*|\[object \w+\]/gu;

/** What of a catalog (`flow.catalog.read`) names things inside the Hub; the browser walks read it through the API. */
export interface CatalogShape {
  actions: readonly { name: string; fields: readonly { choices: readonly string[] }[] }[];
  events: readonly { name: string; choices?: Readonly<Record<string, readonly { value: string | number; label: string }[]>> }[];
}

export function catalogNames(catalog: CatalogShape): CatalogNames {
  // A value that is its own word («Bizum», and «Card» in English) is what the screen says.
  const listed = catalog.events.flatMap((event) =>
    Object.values(event.choices ?? {}).map((values) => values.filter((choice) => choice.value !== choice.label).map((choice) => String(choice.value))),
  );
  return {
    operations: catalog.actions.map((action) => action.name),
    events: catalog.events.map((event) => event.name),
    choiceLists: [...catalog.actions.flatMap((action) => action.fields.filter((field) => field.choices.length > 1).map((field) => field.choices)), ...listed],
  };
}

type Words = { flow: { steps: { operators: Record<string, string> }; picker: { example: string } } };

/** The words before a value, in every language of the screens — those of a comparison («equal to», «uno de») and of an
 *  example («e.g.», «p. ej.») —, read from the app's catalogues: the browser walks run in Node, where a JSON module asks
 *  for an import attribute the SPA's build does not. */
const LOCALES = join(dirname(fileURLToPath(import.meta.url)), '..', 'locale');
const BEFORE_A_VALUE = ['en', 'es'].flatMap((language) => {
  const { steps, picker } = (JSON.parse(readFileSync(join(LOCALES, `${language}.json`), 'utf8')) as Words).flow;
  return [...Object.values(steps.operators), picker.example.replace('{value}', '').trim()];
});

/** A value of a closed list said as it is kept right after the words of a comparison («Direction equal to inbound»,
 *  «Priority one of Alta, high») or of an example («Document type e.g. invoice»): the screen names each by its words. */
function saidAsKept(text: string, kept: ReadonlySet<string>): string[] {
  const found: string[] = [];
  for (const line of text.split(/[\n;·]/)) {
    const said = BEFORE_A_VALUE.map((word) => ` ${line}`.split(` ${word} `)[1]).find((rest) => rest !== undefined);
    if (said !== undefined) found.push(...said.split(',').map((value) => value.trim()).filter((value) => kept.has(value)));
  }
  return found;
}

/** The values of the closed lists of `names` with a letter in them: a number is a number. */
const keptValues = (names: CatalogNames): Set<string> => new Set(names.choiceLists.flat().filter((value) => /\p{L}/u.test(value)));

export function internalCodesIn(text: string, names: CatalogNames): string[] {
  const known = new Set([...names.operations, ...names.events]);
  const found: string[] = [];
  const unpathed = [RAW, DATA_PATH, SECRET_PATH].reduce(
    (rest, pattern) =>
      rest.replace(pattern, (path) => {
        found.push(path);
        return ' ';
      }),
    text,
  );
  // A dotted name is internal if the catalog has it or a part of it is in snake case; a host is neither.
  const rest = unpathed.replace(DOTTED, (name) => {
    if (!known.has(name) && !name.includes('_')) return name;
    found.push(name);
    return ' ';
  });
  for (const pattern of [STEP_ID, SNAKE, CALL_GRANT, RECORD_ID, YES_NO]) for (const match of rest.matchAll(pattern)) found.push(match[0]);
  // A list of one is a word like any other inside a sentence.
  for (const values of names.choiceLists) if (values.length > 1 && text.includes(values.join(', '))) found.push(values.join(', '));
  found.push(...saidAsKept(text, keptValues(names)));
  return [...new Set(found)];
}

/** What a mounted screen reads, a piece of text per line, as a browser's `innerText` keeps its boxes apart. `text()`
 *  glues a label to its value («Activotrue»), and a code glued to a word is no longer a word the detector can tell. */
export function screenText(root: { element: Node }): string {
  const pieces = (node: Node): string[] =>
    node.nodeType === Node.TEXT_NODE ? [node.textContent?.trim() ?? ''] : [...node.childNodes].flatMap(pieces);
  return pieces(root.element).filter(Boolean).join('\n');
}

/** What the fields of a form hold as it is kept inside: a yes or a no written as such, or a value of a closed list as
 *  the action keeps it («high»). A field also holds what the person typed, so only a whole value counts, and a number
 *  is a number. */
export function internalCodesInValues(values: readonly string[], names: CatalogNames): string[] {
  const kept = keptValues(names);
  return [...new Set(values.filter((value) => value === 'true' || value === 'false' || kept.has(value)))];
}
