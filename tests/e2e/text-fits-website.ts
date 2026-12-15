// The website's draft as long as a real restaurant's, put through Website's own API before screens-text-fits.spec.ts
// walks the editor and its preview: the business's name and five sections under their titles as a restaurant writes
// them, so that the page's top bar carries as much as a real one; and the site put back as the run found it.
import { type BrowserContext, expect } from '@playwright/test';

import { api } from './hub-api';
import { A } from './stack';
import { photo, type Site, siteAsFound } from './website-helpers';

const NAME = 'Taberna La Bodeguilla del Puerto';

/** The site as the run found it, to put back. */
let found: Site | undefined;

/** Saves the long draft in the business at `A`, its Website on, after reading the site to put back. */
export async function seedLongSite(context: BrowserContext): Promise<void> {
  const read = await api<Site>(context, A, 'GET', '/website/site');
  expect(read.status, JSON.stringify(read.data)).toBe(200);
  found = read.data;
  const page = await context.newPage();
  const raw = await photo(page, 'Croquetas', 30).finally(() => page.close());
  const dish = await api<{ id: string }>(context, A, 'POST', '/website/images', {
    filename: 'text-fits-dish.jpg',
    content_type: 'image/jpeg',
    data_base64: raw.toString('base64'),
  });
  expect(dish.status, JSON.stringify(dish.data)).toBe(201);
  const now = found.content;
  const content = {
    ...now,
    topbar: { ...now.topbar, name: NAME },
    about: { ...now.about, hidden: false, title: 'Quiénes somos', text: 'Cocina casera de mercado desde 1987, junto al puerto.' },
    catalog: { ...now.catalog, hidden: false, title: 'Nuestra carta', source: 'inventory', category_ids: [] },
    gallery: { ...now.gallery, hidden: false, title: 'Nuestros platos', images: [{ id: dish.data.id }] },
    contact: {
      ...now.contact,
      hidden: false,
      title: 'Horario',
      phone: '+34 912 345 678',
      hours: [{ day: 'mon', intervals: [{ opens: '13:00', closes: '16:30' }] }],
    },
    location: { ...now.location, hidden: false, title: 'Dónde estamos', address_lines: ['Calle del Puerto 14', '28013 Madrid'] },
  };
  const saved = await api(context, A, 'POST', '/website/site', { template: found.template, theme: found.theme, content });
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
}

/** Puts the site back as `seedLongSite` found it. */
export async function removeLongSite(context: BrowserContext): Promise<void> {
  if (found) await siteAsFound(context, found);
  found = undefined;
}
