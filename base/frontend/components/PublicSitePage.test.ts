// PublicSitePage: a page of base's public door, worn in the look of the business's published website when there is
// one: the site's bar (its logo and name back to the website, and the links to the business's other pages, the one open
// marked), the page itself, and the site's footer (its name, its line, the same links and the credit), all in the
// site's colours and letters. Without a published website it is the page alone, as the app paints it.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, type PropType } from 'vue';

import { mountBase } from '../__tests__/mount-base';
import { LOOK } from '../__tests__/public-look';
import type { PublicLook } from '../lib/public-look';
import PublicSitePage from './PublicSitePage.vue';

const HERE = '/p/casa-pepa/menu';

/** A public page that wears the frame around its own content. */
const Page = defineComponent({
  props: { look: { type: Object as PropType<PublicLook | null>, default: null } },
  setup: (props) => () =>
    h(PublicSitePage, { look: props.look, testid: 'door' }, { default: () => h('p', { 'data-testid': 'inside' }, 'The menus') }),
});

function device(dark: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-color-scheme: dark)' && dark,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

async function open(look: PublicLook | null, { dark = false } = {}) {
  device(dark);
  return mountBase(Page, { props: { look }, routes: [HERE], path: HERE } as never);
}

const texts = (nodes: NodeListOf<Element> | undefined) => [...(nodes ?? [])].map((node) => node.textContent?.trim());
const links = (root: Element | null) =>
  [...(root?.querySelectorAll('a') ?? [])].map((a) => [a.textContent?.trim(), a.getAttribute('href'), a.getAttribute('aria-current')]);

afterEach(() => vi.unstubAllGlobals());

describe('PublicSitePage', () => {
  it('without a published website it is the page alone, in the app’s look', async () => {
    const s = await open(null);
    expect(s.inDoc('inside')?.textContent).toBe('The menus');
    expect([s.inDoc('door-site-bar'), s.inDoc('door-site-footer')]).toEqual([null, null]);
    expect(s.inDoc('door')?.getAttribute('style') ?? '').not.toContain('--ion-background-color');
  });

  it('wears the website’s bar: its logo and name back to the site, and the business’s pages with the open one marked', async () => {
    const s = await open(LOOK);
    const bar = s.inDoc('door-site-bar');
    expect(s.inDoc('door-site-home')?.getAttribute('href')).toBe('/');
    expect(s.inDoc('door-site-home')?.textContent?.trim()).toBe('Casa Pepa');
    expect(bar?.querySelector('img')?.getAttribute('src')).toBe('/p/media/casa-pepa/website/img/logo.webp');
    expect(bar?.querySelector('img')?.getAttribute('alt')).toBe('');
    expect(links(bar?.querySelector('nav') ?? null)).toEqual([
      ['Our menus', '/p/casa-pepa/menu', 'page'],
      ['Book', '/p/casa-pepa/book', null],
    ]);
    expect(s.inDoc('inside')?.textContent).toBe('The menus');
  });

  it('wears the website’s footer: its name, its line, the same links and the credit', async () => {
    const s = await open(LOOK);
    const footer = s.inDoc('door-site-footer');
    expect(links(footer)).toEqual([
      ['Casa Pepa', '/', null],
      ['Our menus', '/p/casa-pepa/menu', 'page'],
      ['Book', '/p/casa-pepa/book', null],
      ['ERPlora', 'https://erplora.com', null],
    ]);
    expect(texts(footer?.querySelectorAll('p'))).toEqual(['Casa Pepa S.L.', `© ${new Date().getFullYear()} ERPlora`]);
  });

  it('a site without a logo, a footer line or other pages shows none', async () => {
    const s = await open({ ...LOOK, logo_url: '', footer_text: '', links: [] });
    expect(s.inDoc('door-site-bar')?.querySelector('img')).toBeNull();
    expect(s.inDoc('door-site-bar')?.querySelector('nav')).toBeNull();
    expect(texts(s.inDoc('door-site-footer')?.querySelectorAll('p'))).toEqual([`© ${new Date().getFullYear()} ERPlora`]);
  });

  it('a logo the business’s own Hub does not serve is left out', async () => {
    const s = await open({ ...LOOK, logo_url: 'https://example.com/logo.png' });
    expect(s.inDoc('door-site-bar')?.querySelector('img')).toBeNull();
  });

  it('paints the page in the site’s colours and letters, in the mode the device shows for a site in auto', async () => {
    const light = (await open(LOOK)).inDoc('door') as HTMLElement;
    expect(light.style.getPropertyValue('--ion-background-color')).toBe('#fffaf5');
    expect(light.style.getPropertyValue('--site-display-font')).toBe('Iowan Old Style, Georgia, serif');
    const dark = (await open(LOOK, { dark: true })).inDoc('door') as HTMLElement;
    expect(dark.style.getPropertyValue('--ion-background-color')).toBe('#1a120d');
    const alwaysLight = (await open({ ...LOOK, mode: 'light' }, { dark: true })).inDoc('door') as HTMLElement;
    expect(alwaysLight.style.getPropertyValue('--ion-background-color')).toBe('#fffaf5');
  });
});
