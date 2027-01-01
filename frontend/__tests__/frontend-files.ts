// The files the hub's guardrails over its sources read (frontend/*.test.ts): what is under base's frontend and under
// each app's, each guardrail keeping the ones it judges.
import { readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The root of the hub: the paths `frontendFiles` gives are relative to it. */
export const HUB_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Every file under base's frontend and each app's, relative to the hub, sorted; an app without a frontend has none. */
export function frontendFiles(): string[] {
  const roots = [join(HUB_DIR, 'base', 'frontend')];
  for (const app of readdirSync(join(HUB_DIR, 'apps'), { withFileTypes: true })) {
    if (app.isDirectory()) roots.push(join(HUB_DIR, 'apps', app.name, 'frontend'));
  }
  return roots
    .flatMap((root) => {
      try {
        return readdirSync(root, { recursive: true, encoding: 'utf8' }).map((file) => join(root, file));
      } catch {
        return [];
      }
    })
    .map((file) => relative(HUB_DIR, file))
    .sort();
}

/** The scripts and the components of those frontends (`.ts`, `.vue`), without tests, type declarations or test helpers. */
export const frontendSources = (): string[] =>
  frontendFiles().filter((file) => /\.(?:ts|vue)$/.test(file) && !/\.(?:test|spec|d)\.ts$|__tests__/.test(file));
