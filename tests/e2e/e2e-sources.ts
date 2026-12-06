// The e2e's own code, for the Vitest checks that read it.
import { globSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const E2E_DIR = dirname(fileURLToPath(import.meta.url));

/** The e2e's helpers and specs under `root`, relative to it and in its subfolders too: not Vitest's own tests nor what
 *  a run leaves (dot folders) or installed packages. */
export const helpersAndSpecs = (root = E2E_DIR): string[] =>
  globSync('**/*.ts', { cwd: root, exclude: (name) => name === 'node_modules' || name.startsWith('.') || name.endsWith('.test.ts') }).sort();

/** The text of the e2e's file `name`. */
export const read = (name: string): string => readFileSync(join(E2E_DIR, name), 'utf8');

/** The lines of `source` that ask for animations themselves (`getAnimations(`) instead of waiting with `untilStill`. */
export function ownAnimationWaits(source: string): string[] {
  return source.split('\n').filter((line) => /\bgetAnimations\(/.test(line));
}

/** The lines of `source` that sleep a fixed time (`waitForTimeout(`). */
export function sleeps(source: string): string[] {
  return source.split('\n').filter((line) => /\.waitForTimeout\(/.test(line));
}
