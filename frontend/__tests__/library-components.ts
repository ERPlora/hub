// Where each component of the library lives, for the guards that follow a window's refusal into a component it is handed
// to: a window imports them by name from `@erplora/ui/components`, and their file is `packages/ui/src/components/…`.
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const HUB_DIR = join(import.meta.dirname, '..', '..');
const COMPONENTS = join('packages', 'ui', 'src', 'components');

/** The `.vue` file of each component of the library, by its name, relative to the hub. */
export const LIBRARY_COMPONENTS: ReadonlyMap<string, string> = new Map(
  existsSync(join(HUB_DIR, COMPONENTS))
    ? readdirSync(join(HUB_DIR, COMPONENTS), { recursive: true, encoding: 'utf8' })
        .filter((file) => file.endsWith('.vue') && !file.includes('__tests__'))
        .map((file) => [file.split('/').at(-1)!.replace(/\.vue$/, ''), join(COMPONENTS, file)])
    : [],
);

/** The components a script imports from the library, by the name it uses, each as the absolute path of its file. */
export function libraryImports(script: string): Record<string, string> {
  const found: Record<string, string> = {};
  for (const [, names] of script.matchAll(/\bimport\s*\{([^}]*)\}\s*from\s*['"]@erplora\/ui\/components['"]/g)) {
    for (const spec of names.split(',')) {
      const [imported, local = imported] = spec.replace(/^\s*type\s+/, '').split(/\s+as\s+/).map((part) => part.trim());
      const file = LIBRARY_COMPONENTS.get(imported);
      if (local && file) found[local] = join(HUB_DIR, file);
    }
  }
  return found;
}

/** Whether `path` (relative to the hub) is a component file of the library. */
export const isLibraryFile = (path: string): boolean => path.startsWith(COMPONENTS) && path.endsWith('.vue');
