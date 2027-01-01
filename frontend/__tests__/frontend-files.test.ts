// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { frontendFiles, frontendSources } from './frontend-files';

describe('frontendSources', () => {
  it('keeps the scripts and the components of the frontends, without tests, type declarations or test helpers', () => {
    const sources = frontendSources();
    expect(sources).toContain('base/frontend/lib/live-read.ts');
    expect(sources).toContain('base/frontend/pages/AppsPage.vue');
    expect(sources.filter((file) => /\.(?:test|spec|d)\.ts$|__tests__|\.(?:css|json|md)$/.test(file))).toEqual([]);
    expect(frontendFiles().filter((file) => /\.(?:test|d)\.ts$/.test(file)).length > 0).toBe(true);
  });
});
