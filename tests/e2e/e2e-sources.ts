// The e2e's own code, for the Vitest checks that read it.
import { globSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const E2E_DIR = dirname(fileURLToPath(import.meta.url));

/** The files under `root` that match `pattern`, relative to it and in its subfolders too. The walk never enters what a
 *  run leaves (dot folders) nor installed packages: a folder of `.artifacts/` may be deleted while it is being listed. */
export const e2eFiles = (pattern: string, root = E2E_DIR): string[] =>
  globSync(pattern, { cwd: root, exclude: (name) => name === 'node_modules' || name.startsWith('.') }).sort();

/** The e2e's helpers and specs under `root`: not Vitest's own tests. */
export const helpersAndSpecs = (root = E2E_DIR): string[] => e2eFiles('**/*.ts', root).filter((name) => !name.endsWith('.test.ts'));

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
