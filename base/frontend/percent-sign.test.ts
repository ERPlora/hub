// A percentage is written with its sign where the reader's language puts it: «21%» in English, «21 %» in Spanish. The
// platform's `formatPercent` (`@erplora/ui/components`) does it; a screen that glued a fixed « %» to a number wrote the
// Spanish form in every language (hub#5442: «Base €150.00 · 21 % · VAT €31.50» in an English expense). This guard looks
// for the sign written by hand:
// - in the code, a template literal or a concatenation that puts a space and «%» after a number («`${rate} %`»); a «%»
//   right after it with no space is a length of the styles (`width: ${share}%`) and is left alone;
// - in a component's template, «%» after an interpolation («{{ rate }} %», «{{ scale }}%») or written inside one of
//   its expressions (`:helper-text="`${rate} %`"`);
// - in a catalog of texts, «%» after a placeholder («VAT {rate} %»: the figure is given formatted, sign included), or
//   after a digit with the spacing the catalog's language does not use («0 %» in English, «60%» in Spanish).
// A «%» alone (a column «VAT %», a unit beside a field) is no figure and is left alone.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { bare, findingsByApp, HUB, hubFrontends, linesWhere, templateLinesWhere } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';

const WRITE_IT_WITH_THE_PLATFORM =
  'write the percentage with formatPercent of @erplora/ui/components, which puts the sign where the language does; ' +
  'a text takes the figure already formatted, sign included';

const SPACED_SIGN = /^[   ]+%/;

/** In a line of a template: «%» after an interpolation («{{ rate }} %», «{{ scale }}%», «{{ rate }}&nbsp;%»), or
 *  written inside an expression as the code writes it (a space and «%» after a value, or «%» added as a string). */
const TEMPLATE_SIGNS = [/\}\}(?:\s|&nbsp;)*%/, /\}[ \u00a0\u202f]+%/, /\+\s*['"`]\s*%/];

/** Whether `node` glues a space and «%» after a value: in a template literal, or added to it as a string. */
function handWrittenSign(node: ts.Node): boolean {
  if (ts.isTemplateExpression(node)) return node.templateSpans.some((span) => SPACED_SIGN.test(span.literal.text));
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const right = bare(node.right);
    return (ts.isStringLiteral(right) || ts.isNoSubstitutionTemplateLiteral(right)) && /^\s*%/.test(right.text);
  }
  return false;
}

/** The lines of `text` (a `.ts`, or a `.vue` whose scripts and template are read) that write a percentage's sign by hand. */
export function handWrittenSigns(text: string, name: string): number[] {
  if (!text.includes('%')) return [];
  const code = linesWhere(text, name, handWrittenSign);
  const template = templateLinesWhere(text, name, (line) => TEMPLATE_SIGNS.some((sign) => sign.test(line)));
  return [...code, ...template].sort((a, b) => a - b);
}

/** Whether the reader's language puts a space between a number and its «%» («0 %»), as `Intl` writes it. */
function spacedIn(language: string): boolean {
  return /\s%/u.test(new Intl.NumberFormat(language, { style: 'percent' }).format(0));
}

/** The lines of a catalog of texts in `language` with a «%» glued to a placeholder, or to a digit with the spacing the
 *  language does not use. */
export function catalogSigns(text: string, language: string): number[] {
  const wrongAfterDigit = spacedIn(language) ? /\d%/ : /\d\s+%/u;
  // A space JSON escapes (`\u00a0`) is read as the space it is.
  const lines = text.split('\n').map((line) => line.replace(/\\u(?:00a0|202f)/gi, ' '));
  return lines.flatMap((line, index) => (/\{\w+\}\s*%/u.test(line) || wrongAfterDigit.test(line) ? [index + 1] : []));
}

/** Every catalog of texts of base's frontend and each app's, as `<path>:<line>` by app. */
function catalogFindings(): Record<string, string[]> {
  const found: Record<string, string[]> = {};
  for (const { app, dir } of hubFrontends({ ui: false })) {
    const locale = join(dir, 'locale');
    let names: string[];
    try {
      names = readdirSync(locale).filter((name) => name.endsWith('.json'));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue;
      throw error;
    }
    for (const name of names) {
      const file = join(locale, name);
      for (const line of catalogSigns(readFileSync(file, 'utf8'), name.replace(/\.json$/, ''))) {
        (found[app] ??= []).push(`${relative(HUB, file)}:${line}`);
      }
    }
  }
  return found;
}

describe('guardrail: a percentage’s sign goes where the language puts it, never written by hand (hub#5442)', () => {
  it('finds the sign written after a value in the code and the template, and not a length of the styles', () => {
    const planted = [
      // The copies the screens had (lines 1–5).
      "const rate = `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value)} %`;",
      'const shown = output.format === \'percent\' ? `${value} %` : value;',
      'const discount = `−${formatQuantity(item.discount, locale)} %`;',
      "const glued = value + ' %';",
      "const spaced = `${value} %`;",
      // A length of the styles, the shared formatter and a «%» that is no figure.
      'const width = `${share}%`;',
      'const ok = formatPercent(value, locale);',
      "const label = 'VAT %';",
      '// A comment that says `${rate} %` writes nothing.',
    ].join('\n');
    expect(handWrittenSigns(planted, 'format.ts')).toEqual([1, 2, 3, 4, 5]);
    const component = [
      '<template>',
      '  <span>{{ line.taxRate }} %</span>',
      '  <p>{{ themeScale }}%</p>',
      '  <div :style="{ width: `${width}%` }" />',
      '  <span>{{ rate }}</span>',
      // The same sign written inside an expression of the template (lines 6–10).
      '  <span>{{ `${rate} %` }}</span>',
      "  <span>{{ rate + ' %' }}</span>",
      '  <ion-input :helper-text="`${rate} %`" />',
      '  <ion-input :helper-text="rate + \' %\'" />',
      '  <span>{{ rate }}&nbsp;%</span>',
      '</template>',
      '<script setup lang="ts">',
      'const note = `${rate} %`;',
      '</script>',
    ];
    expect(handWrittenSigns(component.join('\n'), 'Row.vue')).toEqual([2, 3, 6, 7, 8, 9, 10, 13]);
  });

  it('finds the sign glued to a placeholder, or to a digit with the spacing the language does not use', () => {
    const catalog = [
      '{',
      '  "base": "Taxable base {rate} %",',
      '  "vat": "VAT {rate}%",',
      '  "rateNoTax": "This operation carries no tax, so its rate is 0 %.",',
      '  "scaleHelp": "Scale the whole interface from 60% to 120%.",',
      '  "rate": "VAT %",',
      '  "shown": "VAT {rate}",',
      // The space written as JSON escapes it (lines 8 and 9).
      '  "escaped": "VAT {rate}\\u00a0%",',
      '  "escapedDigit": "Its rate is 0\\u00a0%.",',
      '}',
    ].join('\n');
    expect(catalogSigns(catalog, 'en')).toEqual([2, 3, 4, 8, 9]);
    expect(catalogSigns(catalog, 'es')).toEqual([2, 3, 5, 8]);
  });

  it('no screen of the Hub, nor of the shared library, writes a percentage’s sign by hand', async () => {
    expect(await findingsByApp(hubFrontends({ ui: true }), handWrittenSigns), WRITE_IT_WITH_THE_PLATFORM).toEqual({});
  }, NO_CLOCK);

  it('no catalog of texts glues the sign to a figure', () => {
    expect(catalogFindings(), WRITE_IT_WITH_THE_PLATFORM).toEqual({});
  });
});
