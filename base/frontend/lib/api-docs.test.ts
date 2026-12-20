import { describe, expect, it } from 'vitest';

import { OPENAPI_HEAD, TAX_CATEGORY_LIST } from '../__tests__/openapi-document';
import { apiDocFileName, apiDocSections } from './api-docs';

const DOCUMENT = {
  ...OPENAPI_HEAD,
  paths: {
    '/api/tax/categories': { get: { ...TAX_CATEGORY_LIST, responses: { '200': { description: 'OK' } } } },
    '/api/reservation/reservations/release_unconfirmed': {
      post: {
        operationId: 'reservation.reservation.release_unconfirmed',
        summary: 'Reservation Release Unconfirmed',
        tags: ['reservation'],
        requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/reservation.ReleaseIn' } } } },
        responses: { '200': { description: 'OK' } },
      },
    },
    '/api/reservation/reservations': {
      get: { operationId: 'reservation.reservation.list', summary: 'Reservation List', tags: ['reservation'], responses: {} },
    },
  },
  components: { schemas: { 'reservation.ReleaseIn': { type: 'object', properties: { days: { type: 'integer' } } } } },
};

const APPS = [
  { id: 'reservation', name: 'Reservations', read: true, write: true },
  { id: 'tax', name: 'Taxes', read: true, write: false },
];

describe('apiDocSections', () => {
  it('one section per app, by name, its routes in path order', () => {
    const sections = apiDocSections(DOCUMENT, APPS);
    expect(sections.map((section) => section.name)).toEqual(['Reservations', 'Taxes']);
    expect(sections[0].routes.map((route) => `${route.method} ${route.path}`)).toEqual([
      'GET /api/reservation/reservations',
      'POST /api/reservation/reservations/release_unconfirmed',
    ]);
  });

  it('each route with what it does, its parameters and the schema of its body', () => {
    const [shop, taxes] = apiDocSections(DOCUMENT, APPS);
    expect(taxes.routes[0]).toMatchObject({
      id: 'tax.category.list',
      summary: 'Category List',
      description: 'Lists the tax categories.',
      parameters: [{ name: 'limit', where: 'query', required: false, type: 'integer', description: 'How many.' }],
      body: null,
    });
    expect(shop.routes[1].body).toEqual({ name: 'reservation.ReleaseIn', schema: { type: 'object', properties: { days: { type: 'integer' } } } });
  });

  it('an app the document has but the list does not name keeps its id; none: no section', () => {
    expect(apiDocSections(DOCUMENT, [APPS[1]]).map((section) => section.name)).toEqual(['reservation', 'Taxes']);
    expect(apiDocSections({ paths: {} }, APPS)).toEqual([]);
  });
});

describe('apiDocFileName', () => {
  it('names the file after the business', () => {
    expect(apiDocFileName('bar-pepe')).toBe('erplora-bar-pepe-openapi.json');
    expect(apiDocFileName('')).toBe('erplora-openapi.json');
  });
});
