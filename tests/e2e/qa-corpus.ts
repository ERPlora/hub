// The files of a corpus of the assistant's QA (qa/probes/, qa/scenarios/), as their readers take them.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { HUB_DIR } from './paths.ts';

/** Every JSON file of `qa/<folder>`, by name, with its text. */
export function corpusFiles(folder: 'probes' | 'scenarios'): { source: string; text: string }[] {
  const dir = join(HUB_DIR, 'tests', 'e2e', 'qa', folder);
  const names = readdirSync(dir).filter((name) => name.endsWith('.json')).sort();
  return names.map((name) => ({ source: name, text: readFileSync(join(dir, name), 'utf8') }));
}
