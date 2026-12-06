import { describe, expect, it } from 'vitest';

import { appCatalogues, appSources, expectInCatalogue, itChecksAppCatalogues, usedKeys } from '../../../../base/frontend/__tests__/app-catalogues';
import en from './en.json';
import es from './es.json';

const CATALOGUES = appCatalogues('expense', en, es);

describe('expense catalogues', () => {
  itChecksAppCatalogues(CATALOGUES, { placeholders: 'and plural forms', coverage: 'own' });

  it('covers every translation key used by the Vue screens', () => {
    const files = appSources(CATALOGUES.frontend, { skip: [], extensions: ['.vue'] });
    expect(files.length).toBeGreaterThan(0);
    expectInCatalogue(CATALOGUES.EN, usedKeys(files, /\$t\(\s*'([^']+)'/g));
  });
});
