// The tests beside a component, by its name: `IssuerPage.vue` → `IssuerPage.test.ts`, `IssuerPage.<what>.test.ts`. The
// guards that ask a component for the common test of its kind look for that test's calls in them.
import { readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

import { HUB } from './frontend-sources';

/** The tests of `component` among `files`. */
export const testsOf = (component: string, files: string[]): string[] =>
  files.filter((file) => file.startsWith(component.replace(/vue$/, '')) && file.endsWith('.test.ts'));

/** How many times `text`, a test, calls the common test `name`: an import of it is not a call. */
export const callsOf = (name: string, text: string): number => text.match(new RegExp(`\\b${name}\\(`, 'g'))?.length ?? 0;

/** How many times the tests beside `component` (its path from the hub's root) call the common test `name`. */
export function callsBeside(component: string, name: string): number {
  const folder = join(HUB, dirname(component));
  return testsOf(basename(component), readdirSync(folder)).reduce((calls, file) => calls + callsOf(name, readFileSync(join(folder, file), 'utf8')), 0);
}
