// HeaderLogo: the top bar's logo in the editor is the business's, shown and never uploaded here; its link takes to
// Settings › Business, where it is uploaded. A site that had a logo of its own keeps it while the business has none.
import { describe, expect, it } from 'vitest';

import { mountWebsite, OWNER } from '../__tests__/mount-website';
import type { LogoFrom } from '../operations';
import HeaderLogo from './HeaderLogo.vue';

const BUSINESS = '/p/media/abc/logo/1f2e3d.png';
const FORMER = '/p/media/abc/website/img/9a8b7c.png';

async function logo(url: string, from: LogoFrom, locale: 'en' | 'es' = 'en') {
  const { wrapper } = await mountWebsite(HeaderLogo, {
    props: { url, from },
    locale,
    session: { ...OWNER, language: locale },
  });
  const part = (name: string) => wrapper.find(`[data-testid="website-logo-${name}"]`);
  return { wrapper, part };
}

describe('HeaderLogo', () => {
  it("shows the business's logo, with no upload, and links to where it is changed", async () => {
    const { wrapper, part } = await logo(BUSINESS, 'business');
    expect(part('image').attributes('src')).toBe(BUSINESS);
    expect(part('image').attributes('alt')).toBe('Logo');
    expect(part('note').text()).toBe("The page shows your business's logo.");
    expect(part('link').text()).toBe('Change the logo');
    expect(part('link').attributes('href')).toBe('/settings#business');
    expect(wrapper.find('input[type="file"]').exists()).toBe(false);
  });

  it('keeps the logo the site had while the business has none', async () => {
    const { part } = await logo(FORMER, 'site');
    expect(part('image').attributes('src')).toBe(FORMER);
    expect(part('note').text()).toBe("Until you upload your business's logo, the page keeps the one it had.");
    expect(part('link').text()).toBe('Upload the logo');
  });

  it('says the business has no logo yet and where to upload it', async () => {
    const { part } = await logo('', 'none');
    expect(part('image').exists()).toBe(false);
    expect(part('empty').exists()).toBe(true);
    expect(part('note').text()).toBe('Your business has no logo yet: upload it and the page will show it.');
    expect(part('link').text()).toBe('Upload the logo');
  });

  it('speaks Spanish', async () => {
    expect((await logo(BUSINESS, 'business', 'es')).part('note').text()).toBe('La página muestra el logo de tu negocio.');
    const site = await logo(FORMER, 'site', 'es');
    expect(site.part('note').text()).toBe('Hasta que subas el logo de tu negocio, la página conserva el que tenía.');
    expect(site.part('link').text()).toBe('Subir el logo');
    const none = await logo('', 'none', 'es');
    expect(none.part('note').text()).toBe('Tu negocio aún no tiene logo: súbelo y la página lo mostrará.');
    expect((await logo(BUSINESS, 'business', 'es')).part('link').text()).toBe('Cambiar el logo');
    expect(none.part('empty').attributes('aria-hidden')).toBe('true');
    expect(none.wrapper.find('h3').text()).toBe('Logo');
  });
});
