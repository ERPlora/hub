import { describe, expect, it } from 'vitest';

import { appCatalogues, appSources, expectInCatalogue, itChecksAppCatalogues, literalKeys, usedKeys } from '../../../../base/frontend/__tests__/app-catalogues';
import en from './en.json';
import es from './es.json';

const CATALOGUES = appCatalogues('agent', en, es);

describe('agent catalogues', () => {
  itChecksAppCatalogues(CATALOGUES, { placeholders: 'and plural forms', coverage: 'own' });

  it('covers every key the page and its components use', () => {
    const files = appSources(CATALOGUES.frontend, { skip: ['locale'], declarations: true });
    const keys = usedKeys(files, literalKeys('agent'));
    expect(keys.length).toBeGreaterThan(10);
    expectInCatalogue(CATALOGUES.EN, keys);
  });
});
