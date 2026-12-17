// The public website's stylesheet as its tests read it: apps/website/frontend/public/site.css without its comments.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SITE_CSS = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'site.css'), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  '',
);
