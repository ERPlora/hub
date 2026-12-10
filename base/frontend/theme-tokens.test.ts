// A `var(--ep-…)` that the theme of @erplora/ui does not declare always paints its fallback, the same in light and
// dark: the «add a step» buttons of an automation came out white in the dark theme from `var(--ep-surface, #fff)`.
// This guard reads the tokens the theme declares and every component, stylesheet and template of the Hub, and finds
// an `--ep-*` read that neither the theme nor the file itself declares (a page outside the app, like the gate pages,
// declares its own).
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { HUB } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';
import { readAll, readText } from '../../vitest.offload';

const USE_THE_THEME =
  'read an --ep-* token the theme of @erplora/ui declares (packages/ui/src/shell/theme), or declare it in the same file';

const THEME = join(HUB, 'packages', 'ui', 'src', 'shell', 'theme');
const DECLARED = /(?:^|[^\w-])(--ep-[a-z0-9-]+)\s*:/g;
const READ = /var\(\s*(--ep-[a-z0-9-]+)\s*[,)]/g;

/** `css` without its block comments, each kept as its line breaks so the lines keep their numbers. */
const withoutComments = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ''));

const declaredIn = (css: string): Set<string> => new Set([...withoutComments(css).matchAll(DECLARED)].map((match) => match[1]));

/** Every `--ep-*` token the theme's stylesheets declare, in light, dark or a palette. */
export function themeTokens(): Set<string> {
  const sheets = readdirSync(THEME).filter((name) => name.endsWith('.css'));
  return new Set(sheets.flatMap((name) => [...declaredIn(readFileSync(join(THEME, name), 'utf8'))]));
}

/** `<line> <token>` for each `--ep-*` that `text` reads and neither `theme` nor `text` itself declares. */
export function undeclaredTokens(text: string, theme: ReadonlySet<string>): string[] {
  const own = declaredIn(text);
  const code = withoutComments(text);
  return [...code.matchAll(READ)]
    .filter(([, token]) => !theme.has(token) && !own.has(token))
    .map((match) => `${code.slice(0, match.index).split('\n').length} ${match[1]}`);
}

/** The Hub's components, stylesheets and templates, tracked or new, without the shared packages (`ui` checks its own). */
function hubStyleFiles(): string[] {
  const listed = execFileSync(
    'git',
    ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', '*.vue', '*.css', '*.html'],
    { cwd: HUB, encoding: 'utf8' },
  );
  return listed.split('\0').filter((path) => path !== '' && !path.startsWith('packages/'));
}

describe('guardrail: every --ep-* token the Hub reads is declared by the theme of @erplora/ui', () => {
  it('reads the theme: the tokens it declares, and not one it never declared', () => {
    const theme = themeTokens();
    for (const token of ['--ep-border', '--ep-surface-muted', '--ep-text-muted', '--ep-on-accent']) {
      expect(theme.has(token), token).toBe(true);
    }
    expect(theme.has('--ep-surface')).toBe(false);
  });

  it('finds a token the theme does not declare, with or without a fallback, and nothing else', () => {
    const theme = new Set(['--ep-border', '--ep-text-muted']);
    const sheet = [
      '.a { background: var(--ep-surface, #fff); }',
      '.b { color: var(--ep-text); }',
      '.c { color: var(--ion-color-medium, var(--ep-muted)); }',
      '.d { border: 1px solid var(--ep-border); color: var(--ep-text-muted, #646b78); }',
      '/* var(--ep-surface) is not a read */',
      '.e { --tone: var(--ep-data-${tone}); }',
    ].join('\n');
    expect(undeclaredTokens(sheet, theme)).toEqual(['1 --ep-surface', '2 --ep-text', '3 --ep-muted']);

    const page = ':root {\n  --ep-card: #fff;\n}\nmain { background: var(--ep-card); color: var(--ep-ink); }';
    expect(undeclaredTokens(page, theme)).toEqual(['4 --ep-ink']);

    const commented = '/* the card,\n   on two lines */\n.a { background: var( --ep-surface ); }';
    expect(undeclaredTokens(commented, theme)).toEqual(['3 --ep-surface']);
  });

  it('none is left in the Hub', async () => {
    const theme = themeTokens();
    const files = hubStyleFiles();
    await readAll(files.map((path) => join(HUB, path)));
    const found = files.flatMap((path) => {
      const text = readText(join(HUB, path));
      return text === undefined ? [] : undeclaredTokens(text, theme).map((where) => `${path}:${where}`);
    });
    expect(found, USE_THE_THEME).toEqual([]);
  }, NO_CLOCK);
});
