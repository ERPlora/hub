// A button that saves a file stays on while it saves it, and a tablet often repeats a tap: the shell's guard takes the
// repeat for the same tap because `saveFile` (and `fetchFile` of the library) tell it that the tap started an action.
// A page that hands the browser a file by its own link, or asks the app's `save_download` itself, would save it twice
// on a double tap: this guard reads every frontend source of the Hub for such a download outside `lib/download.ts` and
// its browser half, `lib/browser-file.ts` (no shell in it: the chat page's light bundle opens a file by it too).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const HUB = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const THE_ONE_WAY = ['base/frontend/lib/download.ts', 'base/frontend/lib/browser-file.ts'];

/** A link given a file name to save (`link.download = …`, `download="…"`, `:download="…"`), or the app's command. */
const OWN_DOWNLOAD = [/\.download\s*=[^=]/, /(^|[\s:])download="/m, /['"]save_download['"]/];

/** The lines of `source` that save a file by themselves. */
export function ownDownloads(source: string): string[] {
  return source.split('\n').filter((line) => OWN_DOWNLOAD.some((pattern) => pattern.test(line)));
}

function sources(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    if (name === 'node_modules' || name === '__tests__') return [];
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(ts|vue)$/.test(name) && !/\.test\.ts$/.test(name) ? [path] : [];
  });
}

function frontends(): string[] {
  const apps = readdirSync(join(HUB, 'apps')).map((app) => join(HUB, 'apps', app, 'frontend'));
  return [join(HUB, 'frontend'), join(HUB, 'base', 'frontend'), ...apps].filter((folder) => {
    try {
      return statSync(folder).isDirectory();
    } catch {
      return false;
    }
  });
}

describe('guardrail: every file the Hub saves goes through saveFile (downloads-through-save-file)', () => {
  it('counts a download of its own, and nothing else', () => {
    expect(ownDownloads('  link.download = filename;')).toHaveLength(1);
    expect(ownDownloads('<a :href="url" :download="name">')).toHaveLength(1);
    expect(ownDownloads('<a href="/x.pdf" download="x.pdf">')).toHaveLength(1);
    expect(ownDownloads("await bridge.invoke('save_download', { name, dataBase64 });")).toHaveLength(1);
    expect(ownDownloads(['await saveFile(name, blob, t);', "@download=\"emit('download')\"", 'if (link.download === name) {'].join('\n'))).toEqual([]);
  });

  it('no frontend source of the Hub saves a file by itself', () => {
    const found = frontends()
      .flatMap(sources)
      .filter((file) => !THE_ONE_WAY.includes(relative(HUB, file)))
      .flatMap((file) => ownDownloads(readFileSync(file, 'utf8')).map((line) => `${relative(HUB, file)}: ${line.trim()}`));
    expect(found).toEqual([]);
  });
});
