// No file the Hub saves carries a fixed word in its name. With the Hub in Spanish, Tips › Report saved
// «tips-due-2026-12-09.csv» and the pickup QR «pickup-qr.png»: words written in the code, in English, that never went
// through translation. A file is named by words of the catalogue (`t('…')`) and by data, a date or a number; its
// extension is no word, nor are the few in NEUTRAL, the same in every language.
// Where a name ends up is what is read: the first argument of `saveFile` and `saveCsv`, what a function named
// `…Filename`/`…FileName` returns, the `filename`/`fileName` of an object and the `file-name`, `fileName` or `download`
// of an element. A name kept first in a variable of the same file is read where it is written. Its twin over the server
// is tests/test_guardrails_file_names.py.
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { bare, findingsByApp, hubFrontends, linesWhere } from './__tests__/frontend-sources';
import { ATTRIBUTE, DIRECTIVE, elements, templateRoot, type TemplateProp } from './__tests__/template-ast';
import { NO_CLOCK } from '../../vitest.load';

/** The words a file's name may carry in every language: the brand, the code's own name, the API document's format and
 *  that of a business's archive (`.blueprint.zip`), which the Hub reads back by that name. */
const NEUTRAL = new Set(['erplora', 'qr', 'openapi', 'blueprint']);
const SAVING = new Set(['saveFile', 'saveCsv']);
const NAME_FUNCTION = /file_?name$/i;
/** The keys of an object that name a file, and the attributes of an element that do. */
const NAME_KEYS = new Set(['filename', 'fileName']);
const NAME_ATTRIBUTES = new Set(['file-name', 'fileName', 'download']);
const EXTENSION = /\.[A-Za-z0-9]{2,5}$/;
const WORD = /\p{L}{2,}/gu;
/** What a name's text has in place of each value written into it. */
const VALUE = '{}';

/** The fixed words of the file's name `name`: without its extension, its values (`{}`) and NEUTRAL. */
export function fixedWords(name: string): string[] {
  const stem = name.replace(EXTENSION, '').replaceAll(VALUE, ' ');
  return (stem.match(WORD) ?? []).filter((word) => !NEUTRAL.has(word.toLowerCase()));
}

function joined(lefts: string[], rights: string[]): string[] {
  return (lefts.length ? lefts : [VALUE]).flatMap((left) => (rights.length ? rights : [VALUE]).map((right) => left + right));
}

/** What the variable `variable` is given in its file (`const name = …`), but for those already being `read`. */
function kept(variable: ts.Identifier, read: Set<string>): ts.Expression[] {
  if (read.has(variable.text)) return [];
  read.add(variable.text);
  const given: ts.Expression[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && nameOf(node.name) === variable.text && node.initializer) given.push(node.initializer);
    ts.forEachChild(node, visit);
  };
  visit(variable.getSourceFile());
  return given;
}

/** The texts `node` may give as a name, with `{}` for what is not written there; none for a translation or a datum. */
function texts(node: ts.Expression, read = new Set<string>()): string[] {
  const expression = bare(node);
  if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)) return [expression.text];
  if (ts.isIdentifier(expression)) return kept(expression, read).flatMap((given) => texts(given, new Set(read)));
  if (ts.isTemplateExpression(expression)) {
    return [expression.head.text + expression.templateSpans.map((span) => VALUE + span.literal.text).join('')];
  }
  if (ts.isConditionalExpression(expression)) return [...texts(expression.whenTrue, read), ...texts(expression.whenFalse, read)];
  if (!ts.isBinaryExpression(expression)) return [];
  const operator = expression.operatorToken.kind;
  if (operator === ts.SyntaxKind.PlusToken) return joined(texts(expression.left, read), texts(expression.right, read));
  if (operator === ts.SyntaxKind.BarBarToken || operator === ts.SyntaxKind.QuestionQuestionToken) {
    return [...texts(expression.left, read), ...texts(expression.right, read)];
  }
  return [];
}

function nameOf(node: ts.PropertyName | ts.BindingName | undefined): string {
  return node && (ts.isIdentifier(node) || ts.isStringLiteral(node)) ? node.text : '';
}

/** Whether the function `fn` names a file: its name, or that of the variable it is kept in, says so. */
function namesAFile(fn: ts.Node | undefined): boolean {
  if (!fn) return false;
  if (ts.isFunctionDeclaration(fn) || ts.isMethodDeclaration(fn)) return NAME_FUNCTION.test(nameOf(fn.name));
  if (!ts.isArrowFunction(fn) && !ts.isFunctionExpression(fn)) return false;
  let holder = fn.parent;
  while (ts.isParenthesizedExpression(holder) || ts.isAsExpression(holder)) holder = holder.parent;
  return ts.isVariableDeclaration(holder) && NAME_FUNCTION.test(nameOf(holder.name));
}

/** The function `node` is written in. */
function enclosing(node: ts.Node): ts.Node | undefined {
  let current = node.parent;
  while (current && !ts.isFunctionLike(current)) current = current.parent;
  return current;
}

/** What `node` names a file with, as a place a file's name ends up. */
function named(node: ts.Node): ts.Expression[] {
  if (ts.isCallExpression(node)) {
    const callee = bare(node.expression);
    const name = ts.isPropertyAccessExpression(callee) ? callee.name.text : ts.isIdentifier(callee) ? callee.text : '';
    return SAVING.has(name) && node.arguments.length ? [node.arguments[0]] : [];
  }
  if (ts.isPropertyAssignment(node)) return NAME_KEYS.has(nameOf(node.name)) ? [node.initializer] : [];
  if (ts.isReturnStatement(node)) return node.expression && namesAFile(enclosing(node)) ? [node.expression] : [];
  if (ts.isArrowFunction(node) && !ts.isBlock(node.body)) return namesAFile(node) ? [node.body] : [];
  return [];
}

const withFixedWords = (expression: ts.Expression): boolean => texts(expression).some((text) => fixedWords(text).length > 0);

function boundTexts(source: string): string[] {
  const file = ts.createSourceFile('bound.ts', `(${source});`, ts.ScriptTarget.Latest, true);
  const [statement] = file.statements;
  return statement && ts.isExpressionStatement(statement) ? texts(statement.expression) : [];
}

function propTexts(prop: TemplateProp): string[] {
  if (prop.type === ATTRIBUTE) return NAME_ATTRIBUTES.has(prop.name) ? [prop.value?.content ?? ''] : [];
  if (prop.type !== DIRECTIVE || prop.name !== 'bind' || !NAME_ATTRIBUTES.has(prop.arg?.content ?? '')) return [];
  return boundTexts(prop.exp?.content ?? '');
}

/** The lines of `text` (the file `name`) where a file is named with a fixed word: in its code or in its template. */
export function fixedNames(text: string, name: string): number[] {
  const inCode = linesWhere(text, name, (node) => named(node).some(withFixedWords));
  const root = name.endsWith('.vue') ? templateRoot(text, name) : undefined;
  const inTemplate = root
    ? [...elements(root)]
        .filter((node) => (node.props ?? []).some((prop) => propTexts(prop).some((value) => fixedWords(value).length > 0)))
        .map((node) => node.loc.start.line)
    : [];
  return [...inCode, ...inTemplate];
}

describe('guardrail: a file the Hub saves is named with words of the catalogue, never fixed ones', () => {
  it('a name’s words are what is left without its extension, its values and the neutral words', () => {
    expect(fixedWords('tips-by-{}-{}.csv')).toEqual(['tips', 'by']);
    expect(fixedWords('erplora-{}-openapi.json')).toEqual([]);
    expect(fixedWords('{}-2026-12-09.csv')).toEqual([]);
    expect(fixedWords('qr-menús.png')).toEqual(['menús']);
  });

  it('catches every way a fixed word reaches a file’s name', () => {
    const code = [
      "await saveCsv('tips.csv', csv, t);",
      'export function dueFilename(day: string): string {',
      '  return `tips-due-${day}.csv`;',
      '}',
      "const qrFileName = (slug: string) => (slug ? `menu-${slug}.png` : 'menu.png');",
      "const file = { filename: 'report-' + day + '.pdf', content };",
      "await download.saveFile(name || 'notes.txt', blob, t);",
    ].join('\n');
    expect(fixedNames(code, 'report.ts')).toEqual([1, 3, 5, 6, 7]);
    const keptFirst = ["const name = 'tips.csv';", 'await saveCsv(name, csv, t);', 'const dated = `tips-${day}.csv`;', 'await saveFile(dated, blob, t);'].join('\n');
    expect(fixedNames(keptFirst, 'report.ts')).toEqual([2, 4]);
    const page = [
      '<script setup lang="ts">',
      "const other = 'pickup-qr.png';",
      '</script>',
      '<template>',
      '  <FileButton file-name="pickup-qr.png" />',
      '  <FileButton :file-name="`chat-qr-${slug}.png`" />',
      '  <a :href="url" download="notes.txt">x</a>',
      '</template>',
    ].join('\n');
    expect(fixedNames(page, 'Share.vue')).toEqual([5, 6, 7]);
  });

  it('lets words of the catalogue and data through', () => {
    const code = [
      "await saveCsv(`${t('tip.report.file.due')}-${day}.csv`, csv, t);",
      'export function reportFilename(report: Report, t: Translate): string {',
      "  return `${t(`tip.report.file.${report.by}`)}-${report.date_from}.csv`;",
      '}',
      'await saveFile(attachment.name, blob, t);',
      "const doc = (slug: string) => (slug ? `erplora-${slug}-openapi.json` : 'erplora-openapi.json');",
      "const name = 'notes.csv';",
      "const title = t('tip.report.file.due');",
      'await saveCsv(`${title}.csv`, csv, t);',
      'const handed = file.filename || String(file.id);',
      'await saveFile(handed, blob, t);',
    ].join('\n');
    expect(fixedNames(code, 'report.ts')).toEqual([]);
    const page = ['<template>', '  <FileButton :file-name="`${t(\'chat.page.qrFile\')}.png`" />', '</template>'].join('\n');
    expect(fixedNames(page, 'Share.vue')).toEqual([]);
  });

  it('no file the Hub saves carries a fixed word in its name', async () => {
    const found = Object.values(await findingsByApp(hubFrontends({ ui: true }), fixedNames)).flat();
    expect(found, "name the file with words of the catalogue (t('…')) and data, never with fixed words").toEqual([]);
  }, NO_CLOCK);
});
