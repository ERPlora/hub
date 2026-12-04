// PublicHeader: who a public page belongs to: the business's logo (only one its own Hub serves), its name, the page's
// title and its message, each left out when it is empty.
import { describe, expect, it } from 'vitest';

import { mountBase } from '../__tests__/mount-base';
import PublicHeader from './PublicHeader.vue';

const HEADER = {
  businessName: 'Salón Lucía',
  logoUrl: '/media/logo.png',
  title: 'Book an appointment',
  message: 'We look forward to seeing you.',
  testid: 'page',
};

async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  return mountBase(PublicHeader, { props: { ...HEADER, ...props }, locale });
}

describe('PublicHeader', () => {
  it.each(['/media/logo.png', `${window.location.origin}/logo.png`])('shows a same-origin logo: %s', async (logoUrl) => {
    const s = await setup({ logoUrl });
    expect(s.inDoc('page-business-name')?.textContent).toBe('Salón Lucía');
    expect(s.inDoc('page-title')?.textContent).toBe('Book an appointment');
    expect(s.inDoc('page-message')?.textContent).toBe('We look forward to seeing you.');
    expect(s.inDoc('page-business-logo')?.getAttribute('src')).toBe(logoUrl);
    expect(s.inDoc('page-business-logo')?.getAttribute('alt')).toBe('Salón Lucía logo');
  });

  it.each(['https://example.com/logo.png', '//example.com/logo.png', 'data:image/png;base64,AA=='])('leaves out an image the page cannot load: %s', async (logoUrl) => {
    const s = await setup({ logoUrl });
    expect(s.inDoc('page-business-logo')).toBeNull();
    expect(s.inDoc('page-business-name')?.textContent).toBe('Salón Lucía');
    expect(s.inDoc('page-title')?.textContent).toBe('Book an appointment');
  });

  it('leaves out what it is not given', async () => {
    const s = await setup({ businessName: '', logoUrl: '', title: undefined, message: null });
    expect(['page-business-logo', 'page-business-name', 'page-title', 'page-message'].map(s.inDoc)).toEqual([null, null, null, null]);
    expect(s.wrapper.text()).not.toContain('undefined');
  });

  it.each([
    ['en', { businessName: '' }, 'Book an appointment logo'],
    ['en', { businessName: '', title: null }, 'the business logo'],
    ['es', { businessName: '', title: null }, 'Logo de este negocio'],
    ['es', {}, 'Logo de Salón Lucía'],
    ['en', { alt: 'Our shop' }, 'Our shop'],
  ] as const)('names the logo in %s: %j', async (locale, props, alt) => {
    const s = await setup(props, locale);
    expect(s.inDoc('page-business-logo')?.getAttribute('alt')).toBe(alt);
  });
});
