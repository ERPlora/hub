// The flows the Hub describes, by their id (`CHAT-F08`): the headings of each app's WORKBOOK.md and of the platform's.
// What the assistant's QA cites is checked against them.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { HUB_DIR } from './paths.ts';

const FLOW = /^#{2,4} ([A-Z][A-Z0-9_]*-F\d+)\b/gm;

export const flowsOf = (workbook: string): string[] => [...workbook.matchAll(FLOW)].map((match) => match[1]);

export function describedFlows(): Set<string> {
  const apps = readdirSync(join(HUB_DIR, 'apps')).map((app) => join(HUB_DIR, 'apps', app));
  const workbooks = [join(HUB_DIR, 'base'), ...apps].map((folder) => join(folder, 'WORKBOOK.md')).filter((path) => existsSync(path));
  return new Set(workbooks.flatMap((path) => flowsOf(readFileSync(path, 'utf8'))));
}
