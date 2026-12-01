// English quotes a name with English quotation marks (“…”): the angle quotes «…» are Spanish's, and only the Spanish
// catalogues keep them. Read on every English catalogue of the Hub's SPA, the platform's and each app's.
import { basename, join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

import { flattened, HUB, hubCatalogues } from './hub-catalogues';

const ENGLISH = hubCatalogues().filter((file) => basename(file) === 'en.json');

const angleQuoted = ENGLISH.flatMap((file) => [...flattened(file)].filter(([, message]) => /[«»]/.test(message)));

describe('every English catalogue of the Hub', () => {
  it('is read: the platform’s and every app’s', () => {
    const files = ENGLISH.map((file) => relative(HUB, file));
    expect(files).toContain(join('base', 'frontend', 'locale', 'en.json'));
    expect(files).toContain(join('apps', 'sale', 'frontend', 'locale', 'en.json'));
    expect(files.length).toBeGreaterThan(25);
  });

  it('quotes with “…”, never the Spanish «…»', () => {
    const found = angleQuoted.map(([where, message]) => `${where}: ${message}`);
    expect(found, found.join('\n')).toEqual([]);
  });
});
