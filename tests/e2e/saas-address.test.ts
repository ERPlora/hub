// flow: ninguno — arnés e2e del Hub
// erplora.com's public web sends an address without a language to the same page in the visitor's (`/es/…`, `/en/…`, 302):
// a run that waited for the address it clicked waited for a page that never came.
import { describe, expect, it } from 'vitest';

import { pathWithoutLanguage } from './saas-address';

const at = (url: string) => pathWithoutLanguage(new URL(url));

describe('pathWithoutLanguage(): the path of a page of erplora.com whatever language it was sent to', () => {
  it('takes away the language erplora.com puts before the path', () => {
    expect(at('http://localhost:9771/es/legal/declaracion-responsable/v1/')).toBe('/legal/declaracion-responsable/v1/');
    expect(at('http://localhost:9771/en/demo/?state=expired')).toBe('/demo/');
  });

  it('leaves a path without one as it is', () => {
    expect(at('http://localhost:9771/legal/declaracion-responsable/v1/')).toBe('/legal/declaracion-responsable/v1/');
    expect(at('https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQR?nif=B12345674')).toBe('/wlpl/TIKE-CONT/ValidarQR');
  });

  it('takes only a whole first segment of two letters, never one further on or a longer one', () => {
    expect(at('http://localhost:9771/demo/en/')).toBe('/demo/en/');
    expect(at('http://localhost:9771/eng/demo/')).toBe('/eng/demo/');
    expect(at('http://localhost:9771/es')).toBe('/es');
  });
});
