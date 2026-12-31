// What the tests every app's catalogues share catch and what they let through, on a made-up app «shop» whose sources
// are written to a folder of their own.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import {
  appCatalogues,
  appSources,
  type AppCatalogues,
  type Catalogue,
  expectInCatalogue,
  expectSamePlaceholders,
  expectWords,
  flatten,
  itChecksAppCatalogues,
  literalKeys,
  placeholders,
  sharedCatalogueChecks,
  type SharedTests,
  usedKeys,
} from './app-catalogues';
import { HUB } from './frontend-sources';

const folders: string[] = [];

/** A new folder holding `files` (path → text). */
function folderWith(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'app-catalogues-'));
  folders.push(dir);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}

afterAll(() => {
  for (const dir of folders) rmSync(dir, { recursive: true, force: true });
});

const EN = {
  shop: { list: { title: 'Products', empty: 'No products.' }, status: { open: 'Open', closed: 'Closed' }, count: '{n} product | {n} products' },
};
const ES = {
  shop: { list: { title: 'Productos', empty: 'Sin productos.' }, status: { open: 'Abierto', closed: 'Cerrado' }, count: '{n} producto | {n} productos' },
};

/** A page and a helper naming three keys and building the statuses from a prefix; a test, a declaration and a test
 *  helper name keys the catalogues lack, and are no sources. */
const SOURCES: Record<string, string> = {
  'pages/ListPage.vue': [
    "<template><h1>{{ $t('shop.list.title') }}</h1></template>",
    '<script setup lang="ts">',
    'const label = (status: string) => t(`shop.status.' + '${status}`);',
    '</script>',
  ].join('\n'),
  'lib/labels.ts': "export const empty = () => t('shop.list.empty');\nexport const count = (n: number) => t('shop.count', n);\n",
  'lib/labels.test.ts': "t('shop.only.in.a.test');\n",
  'lib/env.d.ts': "// t('shop.only.in.a.declaration')\n",
  '__tests__/mount.ts': "t('shop.only.in.a.test.helper');\n",
};

const SHOP = folderWith(SOURCES);

const shop = (en: object, es: object, frontend: string = SHOP): AppCatalogues => appCatalogues('shop', en, es, frontend);

/** `catalogue` with the message at `key` replaced by `message`, or taken out without one. */
function edited(catalogue: object, key: string, message?: string): Catalogue {
  const copy = structuredClone(catalogue) as Catalogue;
  const path = key.split('.');
  const last = path.pop() as string;
  const parent = path.reduce((node, part) => node[part] as Catalogue, copy);
  if (message === undefined) delete parent[last];
  else parent[last] = message;
  return copy;
}

const PREFIX = 'live under the app prefix, so merging them into the shell never collides';
const SAME_KEYS = 'have exactly the same keys';
const NOT_EMPTY = 'have no empty message';
const NOT_PASTED = 'have no empty message, and no Spanish that is the English pasted across';
const TIQUE = 'say «tique» in Spanish, never «ticket»';
const TU = 'address the person as «tú» in Spanish, never «usted»';
const MANAGER = 'call the manager role «encargado» in Spanish, as Employees does, never «responsable»';
const RECEIPT = 'call the «tique» a receipt in English, never a ticket';
const ROLE = 'call a printer’s «función» its role in English, never its function';
const PLURALS = 'keep the same placeholders and plural forms in both languages';
const PLACEHOLDERS = 'keep the same placeholders in both languages';
const COVERAGE = 'cover every key the app’s sources use, literal or built from a known prefix';

const titles = (tests: SharedTests): string[] => sharedCatalogueChecks(tests).map(([title]) => title);

/** The shared test called `title` among those `tests` asks for; looked up before it runs, so that a missing one fails
 *  the test rather than passing for an error it was expected to throw. */
function checkNamed(title: string, tests: SharedTests = { placeholders: 'and plural forms' }): (catalogues: AppCatalogues) => void {
  const found = sharedCatalogueChecks(tests).find(([name]) => name === title);
  expect(found, title).toBeDefined();
  return found?.[1] ?? (() => undefined);
}

describe('flatten and placeholders', () => {
  it('give every message by its dotted key, a list’s by its place', () => {
    expect([...flatten({ a: { b: 'x', c: ['y', 'z'] }, d: 'w' })]).toEqual([
      ['a.b', 'x'],
      ['a.c.0', 'y'],
      ['a.c.1', 'z'],
      ['d', 'w'],
    ]);
  });

  it('name each placeholder of a message once, in alphabetical order', () => {
    expect(placeholders('{name} owes {total}; {name} pays | {count} left')).toEqual(['count', 'name', 'total']);
    expect(placeholders('No placeholder')).toEqual([]);
  });

  it('expectSamePlaceholders fails on another placeholder, and on another number of forms only when asked', () => {
    expect(() => expectSamePlaceholders(shop(EN, ES), { pluralForms: true })).not.toThrow();
    const renamed = shop(EN, edited(ES, 'shop.count', '{count} producto | {count} productos'));
    expect(() => expectSamePlaceholders(renamed, { pluralForms: false })).toThrow('shop.count');
    const oneForm = shop(EN, edited(ES, 'shop.count', '{n} productos'));
    expect(() => expectSamePlaceholders(oneForm, { pluralForms: false })).not.toThrow();
    expect(() => expectSamePlaceholders(oneForm, { pluralForms: true })).toThrow('shop.count');
  });
});

describe('appCatalogues', () => {
  it('reads an app’s sources from its own frontend, and base’s from base’s', () => {
    expect(appCatalogues('combo', {}, {}).frontend).toBe(join(HUB, 'apps', 'combo', 'frontend'));
    expect(appCatalogues('base', {}, {}).frontend).toBe(join(HUB, 'base', 'frontend'));
  });

  it('holds both catalogues as they are and flattened', () => {
    const catalogues = shop(EN, ES);
    expect(catalogues).toMatchObject({ app: 'shop', en: EN, es: ES, frontend: SHOP });
    expect(catalogues.EN.get('shop.list.title')).toBe('Products');
    expect(catalogues.ES.get('shop.list.title')).toBe('Productos');
  });
});

describe('appSources', () => {
  const dir = folderWith({ ...SOURCES, 'locale/strings.ts': "t('shop.next.to.the.catalogues');\n" });
  const names = (files: string[]): string[] => files.map((file) => relative(dir, file)).sort();

  it('lists the pages and helpers, without tests, declarations or anything under __tests__', () => {
    expect(names(appSources(dir))).toEqual(['lib/labels.ts', 'locale/strings.ts', 'pages/ListPage.vue']);
  });

  it('skips the folders it is told, and lets declarations in when asked', () => {
    expect(names(appSources(dir, { skip: ['locale'], declarations: true }))).toEqual([
      '__tests__/mount.ts',
      'lib/env.d.ts',
      'lib/labels.ts',
      'pages/ListPage.vue',
    ]);
  });

  it('keeps only the endings it is told', () => {
    expect(names(appSources(dir, { skip: [], extensions: ['.vue'] }))).toEqual(['pages/ListPage.vue']);
  });
});

describe('usedKeys and expectInCatalogue', () => {
  it('find each of the app’s keys a source names, in a template as in a script, and no other', () => {
    const dir = folderWith({ 'Page.vue': "{{ $t('shop.a') }} {{ t('shop.b') }} {{ t('other.c') }} {{ format('shop.d') }}" });
    expect(usedKeys(appSources(dir), literalKeys('shop'))).toEqual([
      { file: join(dir, 'Page.vue'), key: 'shop.a' },
      { file: join(dir, 'Page.vue'), key: 'shop.b' },
    ]);
  });

  it('fail on a key the catalogue lacks, naming the file', () => {
    expect(() => expectInCatalogue(flatten(EN), [{ file: 'Page.vue', key: 'shop.list.title' }])).not.toThrow();
    expect(() => expectInCatalogue(flatten(EN), [{ file: 'Page.vue', key: 'shop.list.missing' }])).toThrow('Page.vue: shop.list.missing');
  });
});

describe('the shared tests', () => {
  it('are named as every app’s catalogue test names them', () => {
    expect(titles({ placeholders: 'and plural forms' })).toEqual([PREFIX, SAME_KEYS, NOT_EMPTY, TIQUE, TU, MANAGER, RECEIPT, ROLE, PLURALS, COVERAGE]);
    expect(titles({ placeholders: 'only', sameInBoth: {}, coverage: { moreFilesThan: 5, moreKeysThan: 20 } })).toEqual([
      PREFIX,
      SAME_KEYS,
      NOT_PASTED,
      TIQUE,
      TU,
      MANAGER,
      RECEIPT,
      ROLE,
      PLACEHOLDERS,
      COVERAGE,
    ]);
    expect(titles({ placeholders: 'own', coverage: 'own' })).toEqual([PREFIX, SAME_KEYS, NOT_EMPTY, TIQUE, TU, MANAGER, RECEIPT, ROLE]);
  });

  it('let a sound app through', () => {
    const tests: SharedTests = { placeholders: 'and plural forms', sameInBoth: {}, coverage: { moreFilesThan: 1, moreKeysThan: 2 } };
    for (const [title, check] of sharedCatalogueChecks(tests)) expect(() => check(shop(EN, ES)), title).not.toThrow();
    for (const [title, check] of sharedCatalogueChecks({ placeholders: 'only' })) expect(() => check(shop(EN, ES)), title).not.toThrow();
  });

  it('catch a message outside the app’s prefix, in either language', () => {
    const check = checkNamed(PREFIX);
    expect(() => check(shop({ ...EN, other: { title: 'Other' } }, ES))).toThrow('other');
    expect(() => check(shop(EN, { ...ES, other: { title: 'Otro' } }))).toThrow('other');
  });

  it('catch a key one of the languages lacks', () => {
    const check = checkNamed(SAME_KEYS);
    expect(() => check(shop(EN, edited(ES, 'shop.list.empty')))).toThrow();
    expect(() => check(shop(edited(EN, 'shop.list.empty'), ES))).toThrow();
  });

  it('catch an empty message, in either language', () => {
    const check = checkNamed(NOT_EMPTY);
    expect(() => check(shop(EN, edited(ES, 'shop.list.empty', '  ')))).toThrow('shop.list.empty');
    expect(() => check(shop(edited(EN, 'shop.list.title', ''), ES))).toThrow('shop.list.title');
  });

  it('catch a Spanish that is the English pasted across, unless the app says it is so on purpose', () => {
    const check = checkNamed(NOT_PASTED, { placeholders: 'only', sameInBoth: {} });
    const onPurpose = checkNamed(NOT_PASTED, { placeholders: 'only', sameInBoth: { 'shop.status.open': 'the same word' } });
    const pasted = shop(EN, edited(ES, 'shop.status.open', 'Open'));
    expect(() => check(pasted)).toThrow('shop.status.open');
    expect(() => onPurpose(pasted)).not.toThrow();
    expect(() => check(shop(EN, edited(ES, 'shop.list.empty', ' ')))).toThrow('shop.list.empty');
  });

  it('catch a Spanish that says «ticket», «Ticket» or the Catalan «tiquet», in any message', () => {
    const check = checkNamed(TIQUE);
    expect(() => check(shop(EN, edited(ES, 'shop.list.title', 'Ticket medio')))).toThrow('shop.list.title: Ticket medio');
    expect(() => check(shop(EN, edited(ES, 'shop.list.empty', 'Sin tickets.')))).toThrow('shop.list.empty: Sin tickets.');
    expect(() => check(shop(EN, edited(ES, 'shop.count', '{n} ticket | {n} tickets')))).toThrow('shop.count');
    expect(() => check(shop(EN, edited(ES, 'shop.status.open', 'Tiquet: {number}')))).toThrow('shop.status.open: Tiquet');
    expect(() => check(shop(EN, edited(ES, 'shop.status.closed', 'El tiquet fiscal')))).toThrow('shop.status.closed: El tiquet');
  });

  it('catch it in capitals too, but for the code of the series TICKET', () => {
    const check = checkNamed(TIQUE);
    expect(() => check(shop(EN, edited(ES, 'shop.list.title', 'TICKETS DE HOY')))).toThrow('shop.list.title: TICKETS DE HOY');
    expect(() => check(shop(EN, edited(ES, 'shop.list.empty', 'TIQUET')))).toThrow('shop.list.empty: TIQUET');
    expect(() => check(shop(EN, edited(ES, 'shop.status.open', 'Serie TICKET: un ticket')))).toThrow('shop.status.open');
  });

  it('leave the keys, «tique», the English and the code of the series TICKET alone', () => {
    const tickets = (catalogue: Catalogue, messages: Catalogue): Catalogue => ({ shop: { ...(catalogue.shop as Catalogue), ...messages } });
    const english = tickets(EN, { tickets: 'Tickets', avgTicket: 'Avg. ticket', series: 'Sales number in TICKET and FACT.' });
    const spanish = tickets(ES, { tickets: 'Tiques', avgTicket: 'Tique medio', series: 'Las ventas numeran en TICKET y FACT: TICKET-2026-000031.' });
    expect(() => checkNamed(TIQUE)(shop(english, spanish))).not.toThrow();
  });

  it('catch a Spanish that calls the manager role «responsable», said of a person, in any case and in the plural (hub#5433)', () => {
    const check = checkNamed(MANAGER);
    expect(() => check(shop(EN, edited(ES, 'shop.list.title', 'Un responsable')))).toThrow('shop.list.title: Un responsable');
    expect(() => check(shop(EN, edited(ES, 'shop.list.empty', 'Preguntado a los responsables.')))).toThrow('shop.list.empty');
    expect(() => check(shop(EN, edited(ES, 'shop.status.open', 'AVISA A UN RESPONSABLE')))).toThrow('shop.status.open: AVISA A UN RESPONSABLE');
    for (const sense of ['Un encargado; responsabilidad del negocio', 'Declaración responsable', 'Responsable: ERPLORA CLOUD SL', 'Responsable']) {
      expect(() => check(shop(EN, edited(ES, 'shop.list.title', sense))), sense).not.toThrow();
    }
  });

  it('catch an English that calls the «tique» a ticket, or does not name it', () => {
    const check = checkNamed(RECEIPT);
    const said = (english: string, spanish: string): AppCatalogues =>
      shop(edited(EN, 'shop.list.title', english), edited(ES, 'shop.list.title', spanish));
    expect(() => check(said('Ticket settings', 'Ajustes del tique'))).toThrow('shop.list.title: Ticket settings');
    expect(() => check(said('The receipt header, where the ticket is printed from.', 'El encabezado del tique, de donde sale el tique.'))).toThrow(
      'shop.list.title: The receipt header',
    );
    expect(() => check(said('{n} ticket | {n} tickets', '{n} tique | {n} tiques'))).toThrow('shop.list.title');
    expect(() => check(said('Cooking count', 'Número de tiques en preparación'))).toThrow('shop.list.title: Cooking count');
  });

  it('leave a «tique» called a receipt, a ticket that is no «tique», the series code TICKET and the app’s sales figures alone', () => {
    const tickets = (catalogue: Catalogue, messages: Catalogue): Catalogue => ({ shop: { ...(catalogue.shop as Catalogue), ...messages } });
    const english = tickets(EN, { copies: 'Receipt copies', kitchen: 'Tickets · {n}', series: 'Receipts number in TICKET.', avgTicket: 'Avg. ticket' });
    const spanish = tickets(ES, { copies: 'Copias del tique', kitchen: 'Comandas · {n}', series: 'Los tiques numeran en TICKET.', avgTicket: 'Tique medio' });
    const figures: SharedTests = { placeholders: 'and plural forms', ticketFigures: ['shop.avgTicket'] };
    expect(() => checkNamed(RECEIPT, figures)(shop(english, spanish))).not.toThrow();
    expect(() => checkNamed(RECEIPT)(shop(english, spanish))).toThrow('shop.avgTicket: Avg. ticket');
  });

  it('catch an English that calls a printer’s «función» its function, or does not call it its role', () => {
    const check = checkNamed(ROLE);
    const said = (english: string, spanish: string): AppCatalogues =>
      shop(edited(EN, 'shop.list.title', english), edited(ES, 'shop.list.title', spanish));
    expect(() => check(said('Printer function', 'Función de impresora'))).toThrow('shop.list.title: Printer function');
    expect(() => check(said('No printer has the “Label” function.', 'Ninguna impresora tiene la función «Etiqueta».'))).toThrow(
      'shop.list.title: No printer has the “Label” function.',
    );
    expect(() => check(said('Each role and its FUNCTIONS', 'Cada función'))).toThrow('shop.list.title: Each role and its FUNCTIONS');
    expect(() => check(said('Printer of its kind', 'La impresora de su función'))).toThrow('shop.list.title: Printer of its kind');
  });

  it('leave a «función» called its role and the verb «funcionar» alone', () => {
    const roles = (catalogue: Catalogue, messages: Catalogue): Catalogue => ({ shop: { ...(catalogue.shop as Catalogue), ...messages } });
    const english = roles(EN, { role: 'Printer role', each: 'Printer of each role', roles: 'Roles', works: 'How it works', worked: 'Whether it worked' });
    const spanish = roles(ES, { role: 'Función de impresora', each: 'Impresora de cada función', roles: 'Funciones', works: 'Cómo funciona', worked: 'Si funcionó' });
    expect(() => checkNamed(ROLE)(shop(english, spanish))).not.toThrow();
  });

  it('catch a Spanish that addresses the person as «usted», in any message', () => {
    const check = checkNamed(TU);
    expect(() => check(shop(EN, edited(ES, 'shop.list.title', 'Gracias por su compra')))).toThrow('shop.list.title: Gracias por su compra');
    expect(() => check(shop(EN, edited(ES, 'shop.list.empty', '¿Está usted seguro?')))).toThrow('shop.list.empty: ¿Está usted');
    expect(() => check(shop(EN, edited(ES, 'shop.status.open', 'Asegúrese de que está encendida.')))).toThrow('shop.status.open');
    expect(() => check(shop(EN, edited(ES, 'shop.status.closed', '- Seleccione una opción -')))).toThrow('shop.status.closed');
    expect(() => check(shop(EN, edited(ES, 'shop.list.empty', 'Por favor, introduzca el código.')))).toThrow('shop.list.empty');
    expect(() => check(shop(EN, edited(ES, 'shop.count', 'Te queda {n} | Quedan {n}. Vuelva a intentarlo.')))).toThrow('shop.count');
  });

  it('leave «tú», «su» of a thing or of someone else, the same verb in the third person and «Pulsera» alone', () => {
    const said = (messages: Catalogue): Catalogue => ({ shop: { ...(ES.shop as Catalogue), ...messages } });
    const english = { shop: { ...(EN.shop as Catalogue), a: 'a', b: 'b', c: 'c', d: 'd', e: 'e', f: 'f', g: 'g' } };
    const spanish = said({
      a: 'Gracias por tu compra',
      b: 'Di qué producto: su id o su nombre.',
      c: 'Permitir que la clienta cancele su cita',
      d: 'Lo que paga el cliente por el menú entero, elija lo que elija.',
      e: 'Cierre de caja',
      f: 'Asegúrate de que está encendida y pulsa «Reintentar».',
      g: 'Pulsera de evento',
    });
    expect(() => checkNamed(TU)(shop(english, spanish))).not.toThrow();
  });

  it('catch another placeholder, with or without plural forms', () => {
    const plurals = checkNamed(PLURALS);
    const placeholdersOnly = checkNamed(PLACEHOLDERS, { placeholders: 'only' });
    const renamed = shop(EN, edited(ES, 'shop.count', '{count} producto | {count} productos'));
    expect(() => plurals(renamed)).toThrow('shop.count');
    expect(() => placeholdersOnly(renamed)).toThrow('shop.count');
  });

  it('catch another number of plural forms only where they are checked', () => {
    const oneForm = shop(EN, edited(ES, 'shop.count', '{n} productos'));
    expect(() => checkNamed(PLURALS)(oneForm)).toThrow('shop.count');
    expect(() => checkNamed(PLACEHOLDERS, { placeholders: 'only' })(oneForm)).not.toThrow();
  });

  it('catch a key a source names that the catalogue lacks', () => {
    const check = checkNamed(COVERAGE);
    expect(() => check(shop(edited(EN, 'shop.list.empty'), edited(ES, 'shop.list.empty')))).toThrow('shop.list.empty');
  });

  it('catch a prefix no key starts with', () => {
    const built = folderWith({ ...SOURCES, 'lib/kinds.ts': 'export const kind = (k: string) => t(`shop.kind.' + '${k}`);\n' });
    const check = checkNamed(COVERAGE);
    expect(() => check(shop(EN, ES, built))).toThrow('shop.kind.');
  });

  it('catch fewer sources or keys than the app says it has', () => {
    const moreFiles = checkNamed(COVERAGE, { placeholders: 'only', coverage: { moreFilesThan: 2 } });
    const moreKeys = checkNamed(COVERAGE, { placeholders: 'only', coverage: { moreKeysThan: 3 } });
    expect(() => moreFiles(shop(EN, ES))).toThrow('expected 2 to be greater than 2');
    expect(() => moreKeys(shop(EN, ES))).toThrow('the scanner found no key');
    expect(() => checkNamed(COVERAGE)(shop(EN, ES, folderWith({})))).toThrow('expected 0 to be greater than 0');
  });
});

describe('itChecksAppCatalogues', () => {
  itChecksAppCatalogues(shop(EN, ES), { placeholders: 'and plural forms', coverage: { moreFilesThan: 1, moreKeysThan: 2 } });

  it('registers one test per shared test in the describe that calls it', ({ task }) => {
    expect(task.suite?.tasks.map(({ name }) => name)).toEqual([
      PREFIX,
      SAME_KEYS,
      NOT_EMPTY,
      TIQUE,
      TU,
      MANAGER,
      RECEIPT,
      ROLE,
      PLURALS,
      COVERAGE,
      'registers one test per shared test in the describe that calls it',
    ]);
  });
});

/** Each folder of the Hub keeping a catalogue of the SPA: base's and every app's. */
function catalogueFolders(): string[] {
  const apps = readdirSync(join(HUB, 'apps')).map((app) => join(HUB, 'apps', app, 'frontend', 'locale'));
  return [join(HUB, 'base', 'frontend', 'locale'), ...apps].filter((dir) => existsSync(join(dir, 'es.json')));
}

describe('every catalogue of the SPA', () => {
  it('runs the shared tests in its own catalogue test, so none of them leaves an app out', () => {
    const found = catalogueFolders();
    expect(found.length).toBeGreaterThan(20);
    const runsThem = (dir: string): boolean => {
      const test = join(dir, 'locale.test.ts');
      return existsSync(test) && readFileSync(test, 'utf8').includes('itChecksAppCatalogues(');
    };
    expect(found.filter((dir) => !runsThem(dir)).map((dir) => relative(HUB, dir))).toEqual([]);
  });
});

describe('expectWords', () => {
  it('passes when each key says its words in both languages', () => {
    expect(() => expectWords(shop(EN, ES), [['shop.list.title', 'Products', 'Productos']])).not.toThrow();
  });

  it('fails on other English, other Spanish or a key that is not there', () => {
    expect(() => expectWords(shop(EN, ES), [['shop.list.title', 'Items', 'Productos']])).toThrow('shop.list.title');
    expect(() => expectWords(shop(EN, ES), [['shop.list.title', 'Products', 'Artículos']])).toThrow('shop.list.title');
    expect(() => expectWords(shop(EN, ES), [['shop.list.subtitle', 'Products', 'Productos']])).toThrow('shop.list.subtitle');
  });
});
