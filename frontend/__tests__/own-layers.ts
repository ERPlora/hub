// The layers a screen draws itself over its page (`role="dialog"` on an element of its own, no Ionic window) that the
// Back does not close: neither the component nor one that mounts it hands it to `useSystemBack`.
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

import { frontendFiles, HUB_DIR } from './frontend-files';

/** An element of the page's own that says it is a dialog; Ionic's windows and FormModal, on them, close by themselves. */
const OWN_DIALOG = /<(?!ion-|FormModal\b)[A-Za-z][\w-]*\b(?:"[^"]*"|[^">])*?\srole="(?:alert)?dialog"/;
const TAKES_BACK = /\buseSystemBack\(/;

/** The components of `sources` (their text by path) that draw such a layer with nobody closing it. */
export function layersBackLeavesOpen(sources: Record<string, string>): string[] {
  const all = Object.entries(sources);
  return all
    .filter(([file, source]) => {
      if (!OWN_DIALOG.test(source) || TAKES_BACK.test(source)) return false;
      const imported = `/${basename(file)}'`;
      return !all.some(([, other]) => other.includes(imported) && TAKES_BACK.test(other));
    })
    .map(([file]) => file);
}

export function layersBackLeavesOpenInTheHub(): string[] {
  const files = frontendFiles().filter((file) => file.endsWith('.vue'));
  return layersBackLeavesOpen(Object.fromEntries(files.map((file) => [file, readFileSync(join(HUB_DIR, file), 'utf8')])));
}
