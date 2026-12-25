// The layers a screen draws itself over its page (`role="dialog"` on an element of its own, no Ionic window), the ones of
// @erplora/ui included, that the browser's Back does not close: neither the component, nor one that mounts it, nor the
// file said to close it hands it to `useSystemBack`.
import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

import { frontendFiles, HUB_DIR } from './frontend-files';

/** An element of the page's own that says it is a dialog; Ionic's windows and FormModal, on them, close by themselves. */
const OWN_DIALOG = /<(?!ion-|FormModal\b)[A-Za-z][\w-]*\b(?:"[^"]*"|[^">])*?\srole="(?:alert)?dialog"/;
const HANDS_IT = /\buseSystemBack\(/;
/** Handed over for the installed app's Back only. */
const NOT_THE_BROWSERS = /\bbrowser:\s*false\b/;

const LIBRARY = 'packages/ui/src';

/** The library's layers closed by a file that does not mount them by their path. */
export const CLOSED_BY: Record<string, string> = {
  [`${LIBRARY}/components/Assistant/AssistantPanel.vue`]: 'base/frontend/components/SystemBackButton.vue',
  [`${LIBRARY}/components/DataTable/DataTableFilterPanel.vue`]: `${LIBRARY}/components/DataTable/useFilterPanel.ts`,
};

const takesBack = (source = ''): boolean => HANDS_IT.test(source) && !NOT_THE_BROWSERS.test(source);

/** The components of `sources` (their text by path) that draw such a layer with nobody closing it. */
export function layersBackLeavesOpen(sources: Record<string, string>, closedBy: Record<string, string> = {}): string[] {
  const all = Object.entries(sources);
  return all
    .filter(([file, source]) => {
      if (!OWN_DIALOG.test(source) || takesBack(source) || takesBack(sources[closedBy[file]])) return false;
      const imported = `/${basename(file)}'`;
      return !all.some(([, other]) => other.includes(imported) && takesBack(other));
    })
    .map(([file]) => file);
}

/** The components of the hub and of the library, and the files that close a layer of the library. */
export function hubAndLibrarySources(): Record<string, string> {
  const library = readdirSync(join(HUB_DIR, LIBRARY), { recursive: true, encoding: 'utf8' }).map((file) => `${LIBRARY}/${file}`);
  const components = [...frontendFiles(), ...library].filter((file) => file.endsWith('.vue'));
  const files = new Set([...components, ...Object.values(CLOSED_BY)]);
  return Object.fromEntries([...files].map((file) => [file, readFileSync(join(HUB_DIR, file), 'utf8')]));
}

export function layersBackLeavesOpenInTheHub(): string[] {
  return layersBackLeavesOpen(hubAndLibrarySources(), CLOSED_BY);
}
