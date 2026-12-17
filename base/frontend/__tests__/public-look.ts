// The look a business's published website hands its other public pages (`website.public.look`), as base's door embeds
// it in a page's HTML: a classic site in Terracotta-like colours, «auto» mode, with «Our menus», «Book» and its «About us»
// section in its bar, «Our menus» and the section in its footer, and «Log in».
import type { PublicLook } from '../lib/public-look';

export const LOOK: PublicLook = {
  template: 'classic',
  mode: 'auto',
  light: {
    primary: '#b4441c',
    on_primary: '#ffffff',
    accent: '#e3a33b',
    on_accent: '#000000',
    bg: '#fffaf5',
    surface: '#f6ece2',
    text: '#2a1d15',
    muted: '#6b5547',
    border: '#e8d6c6',
    link: '#9c3812',
  },
  dark: {
    primary: '#f08a5d',
    on_primary: '#000000',
    accent: '#e3a33b',
    on_accent: '#000000',
    bg: '#1a120d',
    surface: '#241912',
    text: '#f5ebe2',
    muted: '#c3ab99',
    border: '#3d2b20',
    link: '#f4a27d',
  },
  letters: { display: 'Iowan Old Style, Georgia, serif', text: 'Avenir Next, Arial, sans-serif' },
  name: 'Casa Pepa',
  logo_url: '/p/media/casa-pepa/website/img/logo.webp',
  footer_text: 'Casa Pepa S.L.',
  bar_links: [
    { href: '/p/casa-pepa/menu', label: 'Our menus' },
    { href: '/p/casa-pepa/book', label: 'Book' },
    { href: '/#about', label: 'About us' },
  ],
  footer_links: [
    { href: '/p/casa-pepa/menu', label: 'Our menus' },
    { href: '/#about', label: 'About us' },
  ],
  login: { href: '/auth/login', label: 'Log in' },
};
