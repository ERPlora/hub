// What a screen of Automations must never show a person: the name an operation or an event has inside the Hub
// («task.task.create», «sale.sale.completed»), the id of a step («s4»), a name in snake case («in_progress»), the name
// of a permission to call another system («http:https://…»), the path of a datum («input.by_customer», «secret.SHOP_TOKEN») or the values
// of a closed list as they are kept («low, medium, high, urgent»; in a field of a form, «high») or a yes or a no as it is
// kept («true»). Each of them has its words. The tests of the screens and the browser walks of Automations share it, so a
// new screen or a new line that shows one fails, whatever the site.

/** The internal names of a business's catalog. */
export interface CatalogNames {
  operations: readonly string[];
  events: readonly string[];
  /** The values of each closed list an action takes, as they are kept. */
  choiceLists: readonly (readonly string[])[];
}

/** A name of three dotted parts, as operations and events are named; a host («api.example.com») is one too. */
const DOTTED = /(?<![\p{L}\p{N}_.])[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*){2}(?![\p{L}\p{N}_]|\.[\p{L}\p{N}])/gu;
const DATA_PATH = /(?<![\p{L}\p{N}_.@/-])(?:input|steps)(?:\.[A-Za-z_][A-Za-z0-9_]*)+/gu;
/** A secret named as a path; written between braces it is the way to write one, not a name on view. */
const SECRET_PATH = /(?<![\p{L}\p{N}_.@/{-])secret\.[A-Za-z_][A-Za-z0-9_]*/gu;
const STEP_ID = /(?<![\p{L}\p{N}_.-])s\d+(?![\p{L}\p{N}_])/gu;
const SNAKE = /(?<![\p{L}\p{N}_.@/-])[a-z][a-z0-9]*(?:_[a-z0-9]+)+(?![\p{L}\p{N}_@])/gu;
const CALL_GRANT = /http:https?:\/\//gu;
const YES_NO = /(?<![\p{L}\p{N}_.-])(?:true|false)(?![\p{L}\p{N}_])/gu;

/** What of a catalog (`flow.catalog.read`) names things inside the Hub; the browser walks read it through the API. */
export interface CatalogShape {
  actions: readonly { name: string; fields: readonly { choices: readonly string[] }[] }[];
  events: readonly { name: string }[];
}

export function catalogNames(catalog: CatalogShape): CatalogNames {
  return {
    operations: catalog.actions.map((action) => action.name),
    events: catalog.events.map((event) => event.name),
    choiceLists: catalog.actions.flatMap((action) => action.fields.filter((field) => field.choices.length > 1).map((field) => field.choices)),
  };
}

export function internalCodesIn(text: string, names: CatalogNames): string[] {
  const known = new Set([...names.operations, ...names.events]);
  const found: string[] = [];
  const unpathed = [DATA_PATH, SECRET_PATH].reduce(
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
  for (const pattern of [STEP_ID, SNAKE, CALL_GRANT, YES_NO]) for (const match of rest.matchAll(pattern)) found.push(match[0]);
  for (const values of names.choiceLists) if (text.includes(values.join(', '))) found.push(values.join(', '));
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
  const kept = new Set(names.choiceLists.flat().filter((value) => /\p{L}/u.test(value)));
  return [...new Set(values.filter((value) => value === 'true' || value === 'false' || kept.has(value)))];
}
