// A stylesheet an app loads without `scoped` (a `.css` it imports, a `<style>` with no `scoped`) stays on the page once its
// screen has been opened, so a rule of it that matches what another app wears restyles that app until the Hub is
// reloaded: Invoicing's `.sheet-foot` shrank «Charge» in Sales' charge sheet (hub#4536). base's global sheets are the
// platform's, there for the apps to wear, and are not checked.
import { readFile } from 'node:fs/promises';
import { basename, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

import { type Frontend, frontendSources, HUB, hubFrontends } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';

/** `text` without its comments and its quoted strings, which may hold dots that are no class. */
function bareCss(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/'[^']*'|"[^"]*"/g, '""');
}

/** The classes a selector needs on the elements it styles; what `:not()` rules out is not needed. */
function needed(selector: string): string[] {
  const kept = selector.replace(/:not\([^)]*\)/g, '');
  return [...new Set([...kept.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((match) => match[1]))];
}

/** Each selector of a stylesheet, nested rules and at-rules' insides included, by the classes it needs. */
export function selectorClasses(css: string): string[][] {
  const selectors: string[][] = [];
  let prelude = '';
  for (const char of bareCss(css)) {
    if (char === '{') {
      for (const selector of prelude.split(/,(?![^(]*\))/)) {
        const classes = needed(selector);
        if (classes.length) selectors.push(classes);
      }
      prelude = '';
    } else if (char === '}' || char === ';') prelude = '';
    else prelude += char;
  }
  return selectors;
}

interface StyleBlock {
  css: string;
  scoped: boolean;
  src?: string;
}

/** The `<style>` blocks of a component: their rules, whether they are scoped (or a CSS module) and the file they load. */
export function styleBlocks(sfc: string): StyleBlock[] {
  return [...sfc.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style>/g)].map(([, attributes, css]) => ({
    css,
    scoped: /\b(scoped|module)\b/.test(attributes),
    src: /\bsrc="([^"]+)"/.exec(attributes)?.[1],
  }));
}

/** The classes a component's template writes: in a static `class`, and the names in a bound one. */
export function templateClasses(sfc: string): string[] {
  const start = sfc.indexOf('<template>');
  const end = sfc.lastIndexOf('</template>');
  if (start === -1 || end === -1) return [];
  const template = sfc.slice(start, end);
  const classes = new Set<string>();
  const add = (words: string) => words.split(/\s+/).forEach((word) => /^-?[_a-zA-Z][\w-]*$/.test(word) && classes.add(word));
  for (const [, words] of template.matchAll(/\sclass="([^"]*)"/g)) add(words);
  for (const [, bound] of template.matchAll(/\s(?::|v-bind:)class="([^"]*)"/g)) {
    for (const [, literal] of bound.matchAll(/'([^']*)'|`([^`$]*)/g)) add(literal ?? '');
    for (const [, key] of bound.matchAll(/[{,]\s*([_a-zA-Z][\w]*)\s*:/g)) add(key);
  }
  return [...classes];
}

/** The `.css` files a frontend loads for the whole page: imported by its code, or by a `<style src>` with no `scoped`. */
export function globalSheets(texts: ReadonlyMap<string, string>): Set<string> {
  const names = new Set<string>();
  for (const [file, text] of texts) {
    if (file.endsWith('.css')) continue;
    for (const [, path] of text.matchAll(/import\s+['"]([^'"]+\.css)['"]/g)) names.add(basename(path));
    for (const block of styleBlocks(text)) if (block.src && !block.scoped) names.add(basename(block.src));
  }
  return names;
}

/** A selector a frontend styles for the whole page, by the classes it needs, and where. */
interface GlobalRule {
  classes: string[];
  file: string;
}

/** What a frontend styles for the whole page, and where each class is worn or styled at all. */
export interface Classes {
  global: GlobalRule[];
  used: Map<string, string>;
}

/** What `texts` (a frontend's files, by path from the hub) style globally and wear or style anywhere. */
export function classesOf(texts: ReadonlyMap<string, string>): Classes {
  const global: GlobalRule[] = [];
  const used = new Map<string, string>();
  const styled = (selectors: string[][], file: string, isGlobal: boolean) => {
    for (const classes of selectors) {
      classes.forEach((name) => used.has(name) || used.set(name, file));
      if (isGlobal) global.push({ classes, file });
    }
  };
  const sheets = globalSheets(texts);
  for (const [file, text] of texts) {
    if (file.endsWith('.css')) styled(selectorClasses(text), file, sheets.has(basename(file)));
    if (!file.endsWith('.vue')) continue;
    templateClasses(text).forEach((name) => used.has(name) || used.set(name, file));
    for (const block of styleBlocks(text)) styled(selectorClasses(block.css), file, !block.scoped);
  }
  return { global, used };
}

/** Each rule an app styles for the whole page that matches what another frontend wears or styles, as
 *  `<selector's classes>: <where> · <where else>`. */
export function sharedGlobals(frontends: ReadonlyMap<string, Classes>): string[] {
  const found = new Set<string>();
  for (const [app, { global }] of frontends) {
    if (app === 'base' || app === 'ui') continue;
    for (const { classes, file } of global) {
      for (const [other, { used }] of frontends) {
        if (other === app || !classes.every((name) => used.has(name))) continue;
        found.add(`${classes.map((name) => `.${name}`).join(' ')}: ${file} · ${used.get(classes[0])}`);
      }
    }
  }
  return [...found].sort();
}

async function readFrontend({ dir }: Frontend): Promise<Map<string, string>> {
  let files: string[];
  try {
    files = [...new Set([...(await frontendSources(dir, 'code')), ...(await frontendSources(dir, 'styles'))])];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return new Map();
    throw error;
  }
  return new Map(await Promise.all(files.map(async (file) => [relative(HUB, file), await readFile(file, 'utf8')] as const)));
}

describe('guardrail: a class an app styles for the whole page is its own', () => {
  it('reads each selector by the classes it needs, nested rules and at-rules too, not values, strings or comments', () => {
    const css = [
      '/* .not-a-class */',
      '.sheet-foot { display: flex; background: url("img.png"); }',
      '@media (max-width: 767px) { .sheet-desk, a.sheet-paper:not(.sheet-row--head) { padding: 0.5rem; } }',
      ".quote :is(.ion-page, .x) [data-x='a.b'] { margin: 1.5rem; }",
      'ion-modal { --width: 1px; }',
    ].join('\n');
    expect(selectorClasses(css)).toEqual([['sheet-foot'], ['sheet-desk'], ['sheet-paper'], ['quote', 'ion-page', 'x']]);
  });

  it('reads the classes a template writes, static and bound', () => {
    const sfc = [
      '<template>',
      '  <ion-footer class="sheet-foot  ion-no-border">',
      "    <p :class=\"['pay-err', { 'pay-err--on': on, active: x }]\" />",
      '  </ion-footer>',
      '</template>',
    ].join('\n');
    expect(templateClasses(sfc).sort()).toEqual(['active', 'ion-no-border', 'pay-err', 'pay-err--on', 'sheet-foot']);
  });

  it('tells a global stylesheet from a scoped one', () => {
    const texts = new Map([
      ['apps/x/frontend/A.vue', "<script setup>import './global.css';</script><style>.loud {}</style><style scoped>.quiet {}</style>"],
      ['apps/x/frontend/B.vue', '<style scoped src="./scoped.css"></style>'],
      ['apps/x/frontend/global.css', '.shared {}'],
      ['apps/x/frontend/scoped.css', '.own {}'],
    ]);
    expect(classesOf(texts).global.map((rule) => rule.classes.join()).sort()).toEqual(['loud', 'shared']);
  });

  it('catches a rule one app styles globally that matches what another wears, not one under its own class', () => {
    const css = '.sheet-foot {} .sheet-paper .sheet-foot {} .ion-palette-dark .pay {}';
    const invoice = classesOf(new Map([['apps/invoice/frontend/sheet.css', css], ['apps/invoice/frontend/S.vue', "<script>import './sheet.css'</script>"]]));
    const sale = classesOf(new Map([['apps/sale/frontend/Foot.vue', '<template><ion-footer class="sheet-foot" /></template><style scoped>.pay {}</style>']]));
    const base = classesOf(new Map([['base/frontend/A.vue', '<style>.pay {}</style>']]));
    expect(sharedGlobals(new Map([['invoice', invoice], ['sale', sale], ['base', base]]))).toEqual([
      '.sheet-foot: apps/invoice/frontend/sheet.css · apps/sale/frontend/Foot.vue',
    ]);
  });

  it('no app styles for the whole page a class that base, ui or another app wears or styles', async () => {
    const frontends = hubFrontends({ ui: true });
    const read = await Promise.all(frontends.map(async (frontend) => [frontend.app, classesOf(await readFrontend(frontend))] as const));
    expect(sharedGlobals(new Map(read)), 'scope the style, or name the class after its app').toEqual([]);
  }, NO_CLOCK);
});
