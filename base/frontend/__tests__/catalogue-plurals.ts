// Test helper of the SPA's catalogues (hub#1124): a count is said in the singular or in the plural, never as
// «product(s)» or «opción(es)», which shows the parentheses on screen whatever the number, and never with the noun in
// the plural whatever the figure («1 usadas»). A message with a count has vue-i18n's forms instead («{n} row | {n}
// rows»), and the code passes the number when it translates. An app's catalogue test asserts
// `expect(pluralsInParentheses(EN, ES)).toEqual([])` with its flattened catalogues. For the tests of every app: free
// of side effects.

/** A plural ending glued to a word in parentheses: «row(s)», «opción(es)», «categoría(s)», «category(ies)». */
const IN_PARENTHESES = /\p{L}\((?:s|es|as|os|ies)\)/u;

/** Every message of `catalogues` (key → message) that spells a plural in parentheses, as «key: message». */
export function pluralsInParentheses(...catalogues: ReadonlyMap<string, string>[]): string[] {
  return catalogues.flatMap((catalogue) =>
    [...catalogue].filter(([, message]) => IN_PARENTHESES.test(message)).map(([key, message]) => `${key}: ${message}`),
  );
}

/** A placeholder and the word right after it: «{used} usadas», «{n} filas», «{name} pasa». */
const PLACEHOLDER_AND_WORD = /\{\w+\}\s+(\p{L}{3,})/gu;

/** Words that end in «s» and are never a plural, so they follow an amount or a name too: «{amount} más». */
const NEVER_PLURAL = new Set(['más', 'menos', 'antes', 'después', 'además', 'tras', 'mientras', 'pues', 'gratis']);

/** Whether the Spanish `message` says a plural word right after a placeholder, so the figure in it counts something.
 *  Spanish is read because a noun or an adjective a figure counts ends in «s» in the plural, and a verb after a name
 *  does not («{name} pasa»), as it does in English («{name} has»). */
function countsSomething(message: string): boolean {
  return [...message.matchAll(PLACEHOLDER_AND_WORD)].some(([, word]) => word.endsWith('s') && !NEVER_PLURAL.has(word.toLowerCase()));
}

/** A Spanish message that is only a word in the plural, in lower case: «cubiertos», «reservas». */
const BARE_PLURAL = /^\p{Ll}{2,}s$/u;

/** The two messages of a pair the code chooses between by the figure, «<x>.one» and «<x>.many», have their forms. */
const PAIRED = /\.(?:one|many)$/;

/** Whether the Spanish `message` under `key` is only a word in the plural, so it names what a figure painted beside it
 *  counts («1 cubiertos»). A title starts with a capital and a weekday in English too («lunes», «Monday»). */
function namesWhatAFigureCounts(key: string, message: string, english: string): boolean {
  return BARE_PLURAL.test(message) && !NEVER_PLURAL.has(message) && /^\p{Ll}/u.test(english) && !PAIRED.test(key);
}

/** A slot right after a Spanish plural article: «los {weekday}», «sus {n} filas», «Las {time}». */
const AFTER_A_PLURAL_ARTICLE = /\b(?:los|las|unos|unas|estos|estas|esos|esas|sus|mis|tus|nuestros|nuestras)\s+\{(\w+)\}/giu;

/** The slots of each Spanish message of `ES` (key → message) that come right after a plural article, by key: a figure
 *  or an hour may go there, never a word the screen translates, which comes in the singular of its list («domingo»). */
export function slotsAfterAPluralArticle(ES: ReadonlyMap<string, string>): Map<string, Set<string>> {
  return new Map(
    [...ES]
      .map(([key, message]): [string, Set<string>] => [key, new Set([...message.matchAll(AFTER_A_PLURAL_ARTICLE)].map(([, slot]) => slot))])
      .filter(([, slots]) => slots.size > 0),
  );
}

/** Every message of an app's catalogues (`EN`, `ES`, key → message) that counts something with a figure, or names
 *  what a figure beside it counts, and lacks vue-i18n's singular and plural forms («one | other») in English or in
 *  Spanish, as «key: Spanish message». */
export function countsWithoutForms(EN: ReadonlyMap<string, string>, ES: ReadonlyMap<string, string>): string[] {
  return [...ES]
    .filter(([key, message]) => {
      const english = EN.get(key) ?? '';
      const counts = countsSomething(message) || namesWhatAFigureCounts(key, message, english);
      return counts && !(message.includes('|') && english.includes('|'));
    })
    .map(([key, message]) => `${key}: ${message}`);
}
