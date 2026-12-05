import { describe, expect, it } from 'vitest';

import { appCatalogues, appSources, expectInCatalogue, itChecksAppCatalogues, usedKeys } from '../../../../base/frontend/__tests__/app-catalogues';
import en from './en.json';
import es from './es.json';

const CATALOGUES = appCatalogues('reports', en, es);
const { EN } = CATALOGUES;

describe('reports catalogues', () => {
  itChecksAppCatalogues(CATALOGUES, { placeholders: 'and plural forms', coverage: 'own' });

  it('covers every key the reports components use', () => {
    const files = appSources(CATALOGUES.frontend, { skip: [], extensions: ['.vue'] });
    expect(files.length).toBeGreaterThan(0);
    expectInCatalogue(EN, usedKeys(files, /\$t\(\s*'([^']+)'/g));
  });
});
