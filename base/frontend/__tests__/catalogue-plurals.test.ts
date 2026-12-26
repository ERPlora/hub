// The shared checks that no catalogue spells a plural with «(s)» (hub#1124) nor counts with the noun in the plural
// whatever the figure («1 usadas»): what they catch and what they let through, and the guard of every catalogue of the
// Hub's SPA (hub#1147): the platform's and each app's, in `en` and `es`, and of the code that paints them.
import { existsSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { flatten } from './app-catalogues';
import { countsWithoutForms, pluralsInParentheses, slotsAfterAPluralArticle } from './catalogue-plurals';
import { bare, findingsByApp, hubFrontends } from './frontend-sources';
import { flattened, HUB, hubCatalogues } from './hub-catalogues';
import { NO_CLOCK } from '../../../vitest.load';

const catalogue = (entries: Record<string, string>): Map<string, string> => new Map(Object.entries(entries));

describe('pluralsInParentheses', () => {
  it('names every message that spells a plural in parentheses, in each catalogue it is given', () => {
    const en = catalogue({ 'a.import': 'Import {n} product(s)', 'a.links': 'It stops applying to {count} category(ies)', 'a.ok': 'Add {n} selected' });
    const es = catalogue({ 'a.import': 'Importar {n} producto(s)', 'a.options': 'Se borrarán {count} opción(es)', 'a.ok': 'Añadir {n} seleccionado | Añadir {n} seleccionados' });
    expect(pluralsInParentheses(en, es)).toEqual([
      'a.import: Import {n} product(s)',
      'a.links: It stops applying to {count} category(ies)',
      'a.import: Importar {n} producto(s)',
      'a.options: Se borrarán {count} opción(es)',
    ]);
  });

  it('lets through the forms of vue-i18n and the parentheses that are not a plural', () => {
    const messages = catalogue({
      plural: '{n} row | {n} rows',
      count: 'Tick all of «{category}» ({n})',
      note: 'Slug (optional)',
      unit: 'Price (€)',
      sent: 'Send the order (3)',
    });
    expect(pluralsInParentheses(messages)).toEqual([]);
  });
});

describe('every catalogue of the Hub (hub#1147)', () => {
  it('says a count in the singular or the plural, never «(s)»', () => {
    expect(pluralsInParentheses(...hubCatalogues().map(flattened))).toEqual([]);
  });
});

describe('countsWithoutForms', () => {
  it('names every message whose Spanish counts something with a figure and lacks the singular and plural forms', () => {
    const en = catalogue({
      'a.uses': '{used} used · {remaining} left',
      'a.rows': 'Showing the first {shown} rows.',
      'a.half': '{n} created | {n} created',
      'a.english': '{n} clocked in',
    });
    const es = catalogue({
      'a.uses': '{used} usadas · quedan {remaining}',
      'a.rows': 'Mostrando las primeras {shown} filas.',
      'a.half': '{n} creadas',
      'a.english': '{n} fichado | {n} fichados',
    });
    expect(countsWithoutForms(en, es)).toEqual([
      'a.uses: {used} usadas · quedan {remaining}',
      'a.rows: Mostrando las primeras {shown} filas.',
      'a.half: {n} creadas',
      'a.english: {n} fichado | {n} fichados',
    ]);
  });

  it('names a message that is only a word in the plural, the noun of a figure painted beside it', () => {
    const en = catalogue({ 'a.day.covers': 'covers', 'a.day.bookings': 'bookings', 'a.day.half': 'guest | guests' });
    const es = catalogue({ 'a.day.covers': 'cubiertos', 'a.day.bookings': 'reservas', 'a.day.half': 'comensales' });
    expect(countsWithoutForms(en, es)).toEqual(['a.day.covers: cubiertos', 'a.day.bookings: reservas', 'a.day.half: comensales']);
  });

  it('lets through the forms of vue-i18n, a pair of messages one and many, and what counts nothing', () => {
    const messages = {
      forms: ['{n} row | {n} rows', '{n} fila | {n} filas'],
      same: ['{n} created | {n} created', '{n} creada | {n} creadas'],
      name: ['{name} becomes the general list', '{name} pasa a ser la tarifa general'],
      verb: ['{amount} is more than the rest', '{amount} es más que el resto'],
      more: ['You sold {amount} more than yesterday', 'Has vendido {amount} más que ayer'],
      less: ['There is {amount} less than expected', 'Hay {amount} menos de lo previsto'],
      after: ['{name} comes after this one', 'Sigue {name} después de esta'],
      order: ['Order {n} sent', 'Comanda {n} enviada'],
      label: ['People with this role: {n}', 'Personas con este rol: {n}'],
      unit: ['{n} min', '{n} min'],
      seats: ['{count} pax', '{count} pax'],
      word: ['cover | covers', 'cubierto | cubiertos'],
      weekday: ['Monday', 'lunes'],
      title: ['Bookings', 'Reservas'],
      roles: ['the managers', 'los responsables'],
      'entity.one': ['alias', 'alias'],
      'entity.many': ['aliases', 'alias'],
      'units.days.one': ['day', 'día'],
      'units.days.many': ['days', 'días'],
    };
    const en = catalogue(Object.fromEntries(Object.entries(messages).map(([key, [english]]) => [key, english])));
    const es = catalogue(Object.fromEntries(Object.entries(messages).map(([key, [, spanish]]) => [key, spanish])));
    expect(countsWithoutForms(en, es)).toEqual([]);
  });
});

/** The catalogues of the platform and of each app that has them, flattened, by the folder of its frontend. */
function hubCataloguePairs(): { frontend: string; EN: Map<string, string>; ES: Map<string, string> }[] {
  const read = (dir: string, lang: string): Map<string, string> => flatten(JSON.parse(readFileSync(join(dir, 'locale', `${lang}.json`), 'utf8')) as object);
  return hubFrontends({ ui: false })
    .filter(({ dir }) => existsSync(join(dir, 'locale', 'es.json')))
    .map(({ dir }) => ({ frontend: relative(HUB, dir), EN: read(dir, 'en'), ES: read(dir, 'es') }));
}

/** A sentence of a page's receipt (`key: '<key>'` in a file that answers with `pageReply` of `@erplora/ui`): the panel
 *  translates it with the number of the receipt's links. */
const RECEIPT_SENTENCE = /\bkey:\s*(['"`])([\w.-]+)\1/g;

function receiptSentencesOf(text: string): string[] {
  return text.includes('pageReply') ? [...text.matchAll(RECEIPT_SENTENCE)].map((match) => match[2]) : [];
}

/** A call that translates a key written out whole: `t('<key>'`, `$t("<key>"`; the key is the second group. */
const TRANSLATE_CALL = /\bt\(\s*(['"`])([\w.-]+)\1/g;

/** The text of the call that opens at `open` (its «(»), to its closing «)»: strings and their brackets skipped. */
function callText(text: string, open: number): string {
  let depth = 0;
  let quote = '';
  for (let at = open; at < text.length; at++) {
    const char = text[at];
    if (quote) {
      if (char === '\\') at++;
      else if (char === quote) quote = '';
    } else if (char === "'" || char === '"' || char === '`') quote = char;
    else if (char === '(') depth++;
    else if (char === ')' && --depth === 0) return text.slice(open, at + 1);
  }
  return text.slice(open);
}

/** The name of a property written as one (`n`, `'count'`, `{ n }`). */
function propertyName(property: ts.ObjectLiteralElementLike): string | undefined {
  const name = property.name;
  return name && (ts.isIdentifier(name) || ts.isStringLiteral(name)) ? name.text : undefined;
}

/** Whether a translation passes vue-i18n the number its forms are chosen by: `t(key, n)`, `t(key, { …, n })` or
 *  `{ count }` (the names vue-i18n reads it from), or `t(key, values, n)`. A variable is not read: it may be either. */
function passesTheNumber(call: string): boolean {
  const source = ts.createSourceFile('call.ts', `t${call}`, ts.ScriptTarget.Latest, true);
  const statement = source.statements[0];
  const expression = statement && ts.isExpressionStatement(statement) ? statement.expression : undefined;
  if (!expression || !ts.isCallExpression(expression)) return false;
  const [, values, number] = expression.arguments;
  if (number) return true;
  if (!values) return false;
  const given = bare(values);
  if (ts.isObjectLiteralExpression(given)) {
    return given.properties.some((property) => ts.isSpreadAssignment(property) || ['n', 'count'].includes(propertyName(property) ?? ''));
  }
  return !(ts.isStringLiteralLike(given) || ts.isTemplateExpression(given) || ts.isArrayLiteralExpression(given));
}

/** The translations of a message with forms in `text`, by line, and whether each passes its number. */
function translationsOf(text: string, withForms: ReadonlySet<string>): { key: string; line: number; passes: boolean }[] {
  return [...text.matchAll(TRANSLATE_CALL)]
    .filter((match) => withForms.has(match[2]))
    .map((match) => {
      const open = (match.index ?? 0) + match[0].indexOf('(');
      return { key: match[2], line: text.slice(0, open).split('\n').length, passes: passesTheNumber(callText(text, open)) };
    });
}

describe('translationsOf', () => {
  const withForms = new Set(['a.rows', 'a.uses']);

  it('reads whether each translation of a message with forms passes its number, in a script or a template', () => {
    const source = [
      "const a = t('a.rows', { n: rows.length });",
      "const b = t('a.rows', { count });",
      "const c = t('a.uses', { used: format(used), n: used });",
      "const d = t('a.rows', rows.length);",
      "const e = t('a.uses', { used }, used);",
      '<p>{{ $t("a.rows", { ...values, n }) }}</p>',
      "const f = t('a.uses', { used: format(used) });",
      "const g = t('a.rows');",
      "const h = t('a.rows', `${rows.length}`);",
      "const i = t('a.title', { n: 1 });",
      "const j = t(`a.${kind}`, { used });",
    ].join('\n');
    expect(translationsOf(source, withForms)).toEqual([
      { key: 'a.rows', line: 1, passes: true },
      { key: 'a.rows', line: 2, passes: true },
      { key: 'a.uses', line: 3, passes: true },
      { key: 'a.rows', line: 4, passes: true },
      { key: 'a.uses', line: 5, passes: true },
      { key: 'a.rows', line: 6, passes: true },
      { key: 'a.uses', line: 7, passes: false },
      { key: 'a.rows', line: 8, passes: false },
      { key: 'a.rows', line: 9, passes: false },
    ]);
  });

  it('reads a call that spans lines and carries brackets in its strings', () => {
    const source = ["<ion-note :aria-label=\"t('a.uses', {", "  used: label('(a)'),", '})">', '</ion-note>'].join('\n');
    expect(translationsOf(source, withForms)).toEqual([{ key: 'a.uses', line: 1, passes: false }]);
  });
});

describe('receiptSentencesOf', () => {
  it('reads the sentences a page hands the panel’s receipt, which the panel says with the number of its links', () => {
    const source = [
      "import { pageReply } from '@erplora/ui/components';",
      "const said = one ? { key: 'a.rows', values: { contact } } : { key: 'a.uses', values: {} };",
      "const other = { key: 'a.title' };",
    ].join('\n');
    expect(receiptSentencesOf(source)).toEqual(['a.rows', 'a.uses', 'a.title']);
    expect(receiptSentencesOf(source.replace('pageReply', 'somethingElse'))).toEqual([]);
  });
});

describe('slotsAfterAPluralArticle', () => {
  it('names the slots of each Spanish message that come right after a plural article', () => {
    const es = catalogue({
      'a.week': 'Todos los {weekday} a las {time}',
      'a.rows': 'Borra sus {n} filas',
      'a.start': 'Las {time}; cámbiala en el disparador.',
      'a.each': 'Cada {weekday} a las {time}',
      'a.one': 'El {day} a la {hour}',
    });
    expect(slotsAfterAPluralArticle(es)).toEqual(
      new Map([
        ['a.week', new Set(['weekday', 'time'])],
        ['a.rows', new Set(['n'])],
        ['a.start', new Set(['time'])],
        ['a.each', new Set(['time'])],
      ]),
    );
  });
});

/** The names a translation's values give, each with the expression it is given (a name alone gives itself). */
function valuesGiven(call: string): [name: string, value: ts.Expression][] {
  const source = ts.createSourceFile('call.ts', `t${call}`, ts.ScriptTarget.Latest, true);
  const statement = source.statements[0];
  const expression = statement && ts.isExpressionStatement(statement) ? statement.expression : undefined;
  const values = expression && ts.isCallExpression(expression) ? expression.arguments[1] : undefined;
  if (!values || !ts.isObjectLiteralExpression(bare(values))) return [];
  return (bare(values) as ts.ObjectLiteralExpression).properties.flatMap((property): [string, ts.Expression][] => {
    if (ts.isShorthandPropertyAssignment(property)) return [[property.name.text, property.name]];
    const name = propertyName(property);
    return name && ts.isPropertyAssignment(property) ? [[name, property.initializer]] : [];
  });
}

/** A call of vue-i18n's `t`, however it is reached: `t(…)`, `$t(…)`, `p.t(…)`. */
const TRANSLATION = /^(?:[\w$]+\.)*\$?t\(/;

/** Whether `value` is a word the screen translates: a translation, or a name whose last value in `before` was one. */
function isTranslatedWord(value: ts.Expression, before: string): boolean {
  const given = bare(value);
  if (ts.isIdentifier(given)) {
    const last = [...before.matchAll(new RegExp(String.raw`\b${given.text}\s*=(?![=>])\s*([^\n;]*)`, 'g'))].at(-1);
    return Boolean(last && TRANSLATION.test(last[1]));
  }
  return ts.isCallExpression(given) && TRANSLATION.test(given.getText());
}

/** A translation whose key is built when it runs: `t(`<prefix>${…}`; the prefix is the first group. */
const BUILT_KEY_CALL = /\bt\(\s*`([\w.-]+)\$\{/g;

/** The lines of `text` that hand a translated word to a Spanish slot right after a plural article, of the sentences
 *  `slots` names (key → those slots): «Todos los {weekday}» with «domingo» reads «Todos los domingo». */
function wordsInPluralSlots(text: string, slots: ReadonlyMap<string, ReadonlySet<string>>): number[] {
  const slotsOf = (key: string, built: boolean): Set<string> =>
    new Set([...slots].filter(([sentence]) => (built ? sentence.startsWith(key) : sentence === key)).flatMap(([, names]) => [...names]));
  const calls = [...[...text.matchAll(TRANSLATE_CALL)].map((match) => ({ match, key: match[2], built: false })), ...[...text.matchAll(BUILT_KEY_CALL)].map((match) => ({ match, key: match[1], built: true }))];
  return calls
    .filter(({ match, key, built }) => {
      const open = (match.index ?? 0) + match[0].indexOf('(');
      const names = slotsOf(key, built);
      return valuesGiven(callText(text, open)).some(([name, value]) => names.has(name) && isTranslatedWord(value, text.slice(0, open)));
    })
    .map(({ match }) => text.slice(0, match.index).split('\n').length)
    .sort((a, b) => a - b);
}

describe('wordsInPluralSlots', () => {
  const slots = slotsAfterAPluralArticle(
    catalogue({ 'a.week': 'Todos los {weekday} a las {time}', 'a.rows': 'Borra las {n} filas', 'a.each': 'Cada {weekday} a las {time}', 'a.weeks.0': 'Todos los lunes a las {time}' }),
  );

  it('reads a translated word handed to a slot right after a plural article, by a call or by a name given one', () => {
    const source = [
      "const a = t('a.week', { weekday: t(`a.days.${day}`), time });",
      "const b = p.t('a.week', { weekday: p.t('a.days.6'), time: clock(at) });",
      'const weekday = t(`a.days.${day}`);',
      "const c = t('a.week', { weekday, time });",
      '<p>{{ $t("a.week", { weekday: $t("a.days.0"), time }) }}</p>',
      "const d = t(`a.${kind}`, { weekday: t('a.days.1') });",
    ].join('\n');
    expect(wordsInPluralSlots(source, slots)).toEqual([1, 2, 4, 5, 6]);
  });

  it('lets through a figure, an hour, a datum, a slot after no plural article and a sentence written whole', () => {
    const source = [
      "const a = t('a.rows', { n: rows.length });",
      "const b = t('a.week', { weekday: row.weekday_name, time: clock(at) });",
      "const c = t('a.each', { weekday: t('a.days.6'), time });",
      "const d = t(`a.weeks.${day}`, { time: clock(at) });",
      'const weekday = row.day;',
      "const e = t('a.week', { weekday });",
      "const f = t('a.other', { weekday: t('a.days.6') });",
    ].join('\n');
    expect(wordsInPluralSlots(source, slots)).toEqual([]);
  });
});

describe('every catalogue of the Hub, and the code that paints it', () => {
  it('says a count with its singular and plural forms, in English and in Spanish', () => {
    const pairs = hubCataloguePairs();
    expect(pairs.map(({ frontend }) => frontend)).toEqual(expect.arrayContaining([join('base', 'frontend'), join('apps', 'service', 'frontend')]));
    expect(pairs.flatMap(({ frontend, EN, ES }) => countsWithoutForms(EN, ES).map((found) => `${frontend} › ${found}`))).toEqual([]);
  });

  it('passes every message with forms the number they are chosen by, translating it by its name', async () => {
    const withForms = new Set(hubCataloguePairs().flatMap(({ EN }) => [...EN].filter(([, message]) => message.includes('|')).map(([key]) => key)));
    const named = new Set<string>();
    const find = (text: string): number[] => {
      const found = translationsOf(text, withForms);
      for (const { key } of found) named.add(key);
      for (const key of receiptSentencesOf(text)) named.add(key);
      return found.filter(({ passes }) => !passes).map(({ line }) => line);
    };
    expect(await findingsByApp(hubFrontends({ ui: false }), find)).toEqual({});
    expect(withForms.size).toBeGreaterThan(50);
    expect([...withForms].filter((key) => !named.has(key))).toEqual([]);
  }, NO_CLOCK);

  it('hands no translated word to a Spanish slot right after a plural article: each case has its whole sentence', async () => {
    const slots = slotsAfterAPluralArticle(new Map(hubCataloguePairs().flatMap(({ ES }) => [...ES])));
    expect(slots.size).toBeGreaterThan(10);
    expect(await findingsByApp(hubFrontends({ ui: false }), (text) => wordsInPluralSlots(text, slots))).toEqual({});
  }, NO_CLOCK);
});
