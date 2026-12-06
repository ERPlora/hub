// The editor's top bar shows the business's logo, never an upload of its own, and follows it live: once the business
// uploads or changes it in Settings › Business, the card shows it and the preview reloads with it.
import { describe, expect, it } from 'vitest';

import { mountWebsite } from '../__tests__/mount-website';
import { SITE } from '../__tests__/site';
import WebsitePage from './WebsitePage.vue';

const LOGO = '/p/media/abc/logo/1f2e3d.png';

async function setup() {
  const m = await mountWebsite(WebsitePage, { api: () => Response.json(SITE) });
  const call = await m.live();
  await m.result(call, 'website.site.get', SITE, 1);
  const topbar = () => m.wrapper.get('[data-testid="website-section-topbar"]');
  const frame = () => m.wrapper.get('[data-testid="website-preview-frame"]').attributes('src');
  return { ...m, call, topbar, frame };
}

describe('WebsitePage logo', () => {
  it("shows the business's logo in the top bar, with no upload of its own", async () => {
    const s = await setup();
    expect(s.topbar().find('[data-testid="website-image-logo"]').exists()).toBe(false);
    expect(s.topbar().find('input[type="file"]').exists()).toBe(false);
    expect(s.topbar().get('[data-testid="website-logo-note"]').text()).toBe(
      'Your business has no logo yet: upload it and the page will show it.',
    );
    expect(s.topbar().get('[data-testid="website-logo-link"]').attributes('href')).toBe('/settings#business');
  });

  it('follows the business uploading its logo, and the preview reloads with it', async () => {
    const s = await setup();
    const before = s.frame();
    await s.result(s.call, 'website.site.get', { ...SITE, logo_url: LOGO, logo_from: 'business' }, 2);
    expect(s.topbar().get('[data-testid="website-logo-image"]').attributes('src')).toBe(LOGO);
    expect(s.topbar().get('[data-testid="website-logo-link"]').text()).toBe('Change the logo');
    expect(s.frame()).not.toBe(before);
  });
});
