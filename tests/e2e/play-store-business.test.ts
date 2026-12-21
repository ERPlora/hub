// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { HUB_DIR } from './paths';
import { type Line, SHOWCASES } from './play-store-business';

interface Template {
  language: string;
  vertical: string;
  data: { 'inventory.product': { sku: string }[]; 'inventory.category': { name: string }[]; 'table.table': { number: string }[] };
}

const templateOf = (key: string): Template => {
  const [vertical, language] = key.split('.');
  return JSON.parse(readFileSync(join(HUB_DIR, 'base', 'seeds', `${vertical}.${language}.json`), 'utf8')) as Template;
};

describe('SHOWCASES, the restaurant of the Google Play screenshots', () => {
  it('is once in Spanish in hub a and once in English in hub b', () => {
    expect(SHOWCASES.map((s) => [s.slug, s.lang, s.template])).toEqual([
      ['a', 'es', 'restaurant.es'],
      ['b', 'en', 'restaurant.en'],
    ]);
  });

  for (const showcase of SHOWCASES) {
    const template = templateOf(showcase.template);
    const skus = new Set(template.data['inventory.product'].map((p) => p.sku));
    const lines: Line[] = [
      ...showcase.paid.flatMap((check) => check.lines),
      ...showcase.eating.flatMap((table) => table.lines),
      ...showcase.check,
    ];

    it(`${showcase.lang}: sells only products of its template`, () => {
      expect(lines.map(([sku]) => sku).filter((sku) => !skus.has(sku))).toEqual([]);
    });

    it(`${showcase.lang}: seats only tables of its template`, () => {
      const tables = new Set(template.data['table.table'].map((t) => t.number));
      expect(showcase.eating.map((t) => t.table).filter((n) => !tables.has(n))).toEqual([]);
    });

    it(`${showcase.lang}: routes to the kitchen every category of its template, each once`, () => {
      const routed = showcase.stations.flatMap((station) => station.categories);
      expect([...routed].sort()).toEqual(template.data['inventory.category'].map((c) => c.name).sort());
    });

    it(`${showcase.lang}: ties paid checks to customers it has`, () => {
      const customers = showcase.paid.flatMap((check) => (check.customer === undefined ? [] : [check.customer]));
      expect(customers.filter((index) => index >= showcase.customers.length)).toEqual([]);
    });
  }
});
