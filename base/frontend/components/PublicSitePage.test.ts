// PublicSitePage: a page of base's public door, worn in the look of the business's published website when there is
// one: the site's bar (its logo and name back to the website, its links, the open page marked, behind «Menu» on a narrow
// screen, and «Log in»), the page itself, and the site's footer (its name, its line, its links, «Log in» and the credit),
// all in the site's colours and letters and with its template's character (Bold's bar and footer are always dark).
// Without a published website it is the page alone, as the app paints it. A page that is a screen of its own (the chat)
// takes the screen under the bar, with the footer below it; one inside the website's own window wears the site's
// colours and letters without its bar and footer, which the website around it already shows.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, type PropType } from 'vue';

import { mountBase, settle } from '../__tests__/mount-base';
import { LOOK } from '../__tests__/public-look';
import type { PublicLook } from '../lib/public-look';
import PublicSitePage from './PublicSitePage.vue';

const HERE = '/p/casa-pepa/menu';

/** A public page that wears the frame around its own content. */
const Page = defineComponent({
  props: {
    look: { type: Object as PropType<PublicLook | null>, default: null },
  },
  setup: (props) => () =>
    h(
      PublicSitePage,
      { look: props.look, testid: 'door' },
      { default: () => h('p', { 'data-testid': 'inside' }, 'The menus') },
    ),
});

function device(dark: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-color-scheme: dark)' && dark,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

async function open(look: PublicLook | null, { dark = false, path = HERE } = {}) {
  device(dark);
  return mountBase(Page, { props: { look }, routes: [HERE, path], path } as never);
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

  it('wears the website’s bar: its logo and name back to the site, its links with the open page marked, and «Log in»', async () => {
    const s = await open(LOOK);
    const bar = s.inDoc('door-site-bar');
    expect(s.inDoc('door-site-home')?.getAttribute('href')).toBe('/');
    expect(s.inDoc('door-site-home')?.textContent?.trim()).toBe('Casa Pepa');
    expect(bar?.querySelector('img')?.getAttribute('src')).toBe('/p/media/casa-pepa/website/img/logo.webp');
    expect(bar?.querySelector('img')?.getAttribute('alt')).toBe('');
    expect(links(s.inDoc('door-site-links'))).toEqual([
      ['Our menus', '/p/casa-pepa/menu', 'page'],
      ['Book', '/p/casa-pepa/book', null],
      ['About us', '/#about', null],
    ]);
    expect(links(s.inDoc('door-site-login'))).toEqual([]);
    expect([s.inDoc('door-site-login')?.textContent?.trim(), s.inDoc('door-site-login')?.getAttribute('href')]).toEqual([
      'Log in',
      '/auth/login',
    ]);
    expect(s.inDoc('inside')?.textContent).toBe('The menus');
  });

  it('folds its links behind «Menu» on a narrow screen, as the website does', async () => {
    const s = await open(LOOK);
    const toggle = s.inDoc('door-site-menu') as HTMLButtonElement;
    expect([toggle.getAttribute('aria-label'), toggle.getAttribute('title')]).toEqual(['Menu', 'Menu']);
    expect(toggle.getAttribute('aria-controls')).toBe(s.inDoc('door-site-links')?.id);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(s.inDoc('door-site-links')?.classList.contains('public-site__links--open')).toBe(false);
    toggle.click();
    await settle();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(s.inDoc('door-site-links')?.classList.contains('public-site__links--open')).toBe(true);
  });

  it('says «Menu» in the visitor’s Spanish', async () => {
    device(false);
    const s = await mountBase(Page, { props: { look: LOOK }, routes: [HERE], path: HERE, locale: 'es' } as never);
    expect(s.inDoc('door-site-menu')?.getAttribute('aria-label')).toBe('Menú');
  });

  it('wears the website’s footer: its name, its line, its links without «Book», «Log in» and the credit', async () => {
    const s = await open(LOOK);
    const footer = s.inDoc('door-site-footer');
    expect(links(footer)).toEqual([
      ['Casa Pepa', '/', null],
      ['Our menus', '/p/casa-pepa/menu', 'page'],
      ['About us', '/#about', null],
      ['Log in', '/auth/login', null],
      ['ERPlora', 'https://erplora.com', null],
    ]);
    expect(texts(footer?.querySelectorAll('p'))).toEqual(['Casa Pepa S.L.', `© ${new Date().getFullYear()} ERPlora`]);
  });

  it('a site without a logo, a footer line or links shows none, and no «Menu»', async () => {
    const s = await open({ ...LOOK, logo_url: '', footer_text: '', bar_links: [], footer_links: [] });
    expect(s.inDoc('door-site-bar')?.querySelector('img')).toBeNull();
    expect([s.inDoc('door-site-links'), s.inDoc('door-site-menu')]).toEqual([null, null]);
    expect(texts(s.inDoc('door-site-footer')?.querySelectorAll('p'))).toEqual([`© ${new Date().getFullYear()} ERPlora`]);
    expect(s.inDoc('door-site-login')).not.toBeNull();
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

  it.each(['classic', 'modern', 'minimal', 'bold'])('wears the character of the %s template', async (template) => {
    const s = await open({ ...LOOK, template });
    expect(s.inDoc('door')?.classList.contains(`public-site--${template}`)).toBe(true);
  });

  it('in Bold, the bar and the footer are the website’s dark ones, also on a light page', async () => {
    const s = await open({ ...LOOK, template: 'bold', mode: 'light' });
    for (const part of ['door-site-bar', 'door-site-footer']) {
      const style = (s.inDoc(part) as HTMLElement).style;
      expect([style.getPropertyValue('--ion-background-color'), style.getPropertyValue('--ion-text-color')], part).toEqual([
        '#1a120d',
        '#f5ebe2',
      ]);
    }
    expect((s.inDoc('door') as HTMLElement).style.getPropertyValue('--ion-background-color')).toBe('#fffaf5');
  });

  it('in the other templates the bar and the footer take the page’s colours', async () => {
    for (const template of ['classic', 'modern', 'minimal']) {
      const s = await open({ ...LOOK, template, mode: 'light' });
      for (const part of ['door-site-bar', 'door-site-footer']) {
        expect((s.inDoc(part) as HTMLElement).style.getPropertyValue('--ion-background-color'), `${template} ${part}`).toBe('');
      }
    }
  });
});
