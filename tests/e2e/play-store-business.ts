// The restaurant the Google Play screenshots show, once in Spanish (hub `a`) and once in English (hub `b`): the product's
// own restaurant template for its menu, rooms and tables, and around it what a real evening leaves behind (customers,
// paid checks, tables still eating, dishes in the kitchen and a few invoices to companies). Every name is invented.

/** A product of the restaurant template, by its SKU, and how many. */
export type Line = readonly [sku: string, quantity: number];

type Person = { first_name: string; last_name: string };

export interface Showcase {
  slug: 'a' | 'b';
  lang: 'es' | 'en';
  /** The restaurant template of the catalogue (`base/seeds/<vertical>.<language>.json`). */
  template: string;
  name: string;
  /** The owner, who takes the screenshots, and a waiter who has signed in too (the business's team). */
  person: Person;
  employee: Person;
  issuer: { legal_name: string; tax_id: string; address: string; postal_code: string; city: string; province: string };
  customers: readonly string[];
  /** Companies the restaurant invoices, each with its tax id and the concept of its invoice. */
  companies: readonly { name: string; tax_id: string; address: string; concept: string; amount: number }[];
  /** The kitchen's stations and the template's categories each one prepares. */
  stations: readonly { name: string; color: string; categories: readonly string[] }[];
  /** Checks already paid: their lines, how and, when given, the customer (their place in `customers`). */
  paid: readonly { lines: readonly Line[]; method: 'cash' | 'card'; customer?: number }[];
  /** Tables still eating: the table's number, its guests and the round sent to the kitchen. */
  eating: readonly { table: string; guests: number; lines: readonly Line[] }[];
  /** What the till shows on its open check. */
  check: readonly Line[];
}

/** Apps of a restaurant the screenshots leave on: the restaurant template's own (`verticals`), Staff (which Time clock,
 *  Tasks and Tips need) and VeriFactu, without the two that would ask to be set up first (a WhatsApp number of the
 *  business and a printer on its network). */
export const RESTAURANT_APPS = [
  'attendance', 'cash_register', 'combo', 'customer', 'flow', 'inventory', 'invoice', 'kitchen', 'modifier', 'pricing',
  'reservation', 'sale', 'schedule', 'staff', 'table', 'task', 'tax', 'tip', 'verifactu', 'website',
] as const;

const PAID: Showcase['paid'] = [
  { lines: [['ENT-01', 1], ['PRI-03', 2], ['VIN-02', 2], ['POS-01', 2]], method: 'card', customer: 0 },
  { lines: [['CAF-02', 2], ['CAF-01', 1]], method: 'cash', customer: 2 },
  { lines: [['PRI-04', 2], ['BEB-02', 2], ['ENT-02', 1]], method: 'card', customer: 3 },
  { lines: [['VIN-01', 4], ['ENT-01', 2]], method: 'cash', customer: 4 },
  { lines: [['PRI-01', 1], ['PRI-02', 1], ['VIN-02', 2], ['POS-02', 2], ['CAF-01', 2]], method: 'card', customer: 5 },
  { lines: [['ENT-03', 1], ['BEB-01', 2], ['BEB-03', 1]], method: 'card', customer: 6 },
  { lines: [['CAF-01', 3], ['POS-01', 1]], method: 'cash', customer: 7 },
  { lines: [['PRI-03', 4], ['ENT-02', 2], ['VIN-01', 6]], method: 'card', customer: 1 },
  { lines: [['PRI-02', 2], ['ENT-03', 1], ['VIN-02', 2], ['CAF-02', 2]], method: 'card', customer: 8 },
  { lines: [['PRI-04', 1], ['VIN-01', 2], ['POS-02', 1]], method: 'cash', customer: 9 },
  { lines: [['ENT-01', 2], ['PRI-01', 2], ['VIN-02', 4], ['POS-01', 2], ['CAF-01', 2]], method: 'card', customer: 0 },
  { lines: [['CAF-02', 1], ['BEB-03', 1]], method: 'cash' },
];

const EATING: Showcase['eating'] = [
  { table: '2', guests: 4, lines: [['ENT-01', 1], ['ENT-02', 1], ['PRI-01', 2], ['PRI-02', 1], ['VIN-02', 3]] },
  { table: '5', guests: 6, lines: [['PRI-03', 3], ['ENT-03', 2], ['BEB-01', 2], ['VIN-01', 4]] },
  { table: 'T2', guests: 3, lines: [['PRI-04', 2], ['ENT-02', 1], ['BEB-02', 3]] },
];

const CHECK: Showcase['check'] = [['ENT-01', 1], ['PRI-04', 2], ['VIN-01', 2], ['POS-01', 1]];

/** The English template's SKUs: the same products in the same order, under English prefixes. */
const ENGLISH_PREFIX: Record<string, string> = { ENT: 'STA', PRI: 'MAI', POS: 'DES', BEB: 'DRI', CAF: 'COF', VIN: 'WIN' };
const english = (lines: readonly Line[]): Line[] =>
  lines.map(([sku, quantity]) => [`${ENGLISH_PREFIX[sku.slice(0, 3)] ?? sku.slice(0, 3)}${sku.slice(3)}`, quantity]);

export const SHOWCASES: readonly Showcase[] = [
  {
    slug: 'a',
    lang: 'es',
    template: 'restaurant.es',
    name: 'Taberna La Plaza',
    person: { first_name: 'Lucía', last_name: 'Navarro' },
    employee: { first_name: 'Miguel', last_name: 'Torres' },
    issuer: { legal_name: 'Taberna La Plaza SL', tax_id: 'B12345674', address: 'Plaza Mayor 3', postal_code: '28012', city: 'Madrid', province: 'Madrid' },
    customers: [
      'Carmen Ruiz Ortega', 'Javier Molina Sanz', 'Ana Belén Castro', 'Marta Delgado Prieto', 'Sergio Romero Gil',
      'Elena Fuentes Marín', 'Diego Herrero Calvo', 'Patricia Vega Lozano', 'Andrés Campos Rubio', 'Rosa Medina Pardo',
    ],
    companies: [
      { name: 'Distribuciones Mirasierra SL', tax_id: 'B87654323', address: 'Calle del Olmo 14, 28005 Madrid', concept: 'Comida de empresa, 18 personas', amount: 52_000 },
      { name: 'Estudio Arquitectura Ribera SL', tax_id: 'B23456783', address: 'Paseo de la Ribera 7, 28014 Madrid', concept: 'Menú de grupo, 8 personas', amount: 21_600 },
    ],
    stations: [
      { name: 'Cocina', color: '#E67E22', categories: ['Entrantes', 'Principales', 'Postres'] },
      { name: 'Barra', color: '#2980B9', categories: ['Bebidas', 'Cafés', 'Vinos y cervezas'] },
    ],
    paid: PAID,
    eating: EATING,
    check: CHECK,
  },
  {
    slug: 'b',
    lang: 'en',
    template: 'restaurant.en',
    name: 'The Olive Tree',
    person: { first_name: 'Sarah', last_name: 'Collins' },
    employee: { first_name: 'Daniel', last_name: 'Moore' },
    issuer: { legal_name: 'Olive Tree Restauración SL', tax_id: 'B12345674', address: 'Paseo Marítimo 21', postal_code: '29016', city: 'Málaga', province: 'Málaga' },
    customers: [
      'Emma Whitfield', 'James Harper', 'Sofia Lindqvist', 'Daniel Brooks', 'Olivia Bennett',
      'Lucas Moreau', 'Hannah Fischer', 'Thomas Reid', 'Grace Donnelly', 'Mateo Navarro',
    ],
    companies: [
      { name: 'Costa Sol Events SL', tax_id: 'B87654323', address: 'Avenida de Andalucía 40, 29007 Málaga', concept: 'Team dinner, 18 guests', amount: 52_000 },
      { name: 'Blue Harbour Yachts SL', tax_id: 'B23456783', address: 'Muelle Uno 5, 29001 Málaga', concept: 'Group menu, 8 guests', amount: 21_600 },
    ],
    stations: [
      { name: 'Kitchen', color: '#E67E22', categories: ['Starters', 'Mains', 'Desserts'] },
      { name: 'Bar', color: '#2980B9', categories: ['Drinks', 'Coffees', 'Wine and beer'] },
    ],
    paid: PAID.map((check) => ({ ...check, lines: english(check.lines) })),
    eating: EATING.map((table) => ({ ...table, lines: english(table.lines) })),
    check: english(CHECK),
  },
];
