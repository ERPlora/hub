// What the tests of the assistant-probes*.ts modules share: the catalogues a probe is checked against, a probe,
// and the frames and the outcome of a turn with the real model.
import type { Observed } from './assistant-battery';
import { type Catalog, catalogKey, type Probe, type ProbeOutcome, type Tool } from './assistant-probes';

export const sse = (...frames: object[]): string => frames.map((frame) => `data: ${JSON.stringify(frame)}\n\n`).join('');

const tool = (name: string, kind: 'read' | 'write', asks: string[] = [], risk = 'normal'): Tool => ({
  name,
  tool_name: name.replace(/\./g, '__'),
  app_label: name.split('.')[0],
  kind,
  permission: `${name.split('.')[0]}.x`,
  risk,
  description: `What ${name} does.`,
  asks,
  input_schema: {},
});

export const OWNER_ES: Catalog = [
  tool('base.app.disable', 'write', ['quita la app de reservas', 'apaga Reservas']),
  tool('base.docs.search', 'read', ['¿cómo se hace…?', '¿dónde está…?']),
  tool('customer.customer.create', 'write', ['apúntame a Ana', 'nuevo cliente Luis']),
  tool('customer.customer.delete', 'write', ['borra a Marta', 'quita a ese cliente'], 'high'),
  tool('customer.customer.list', 'read', ['¿qué clientes tengo?', 'búscame a Ana']),
  tool('sale.department.create', 'write', ['crea la sección bebidas', 'nueva familia postres']),
  tool('sale.sale.list', 'read', ['las ventas de ayer', 'enséñame los tickets']),
  tool('sale.sale.today', 'read', ['¿cuánto llevo hoy?', '¿qué he vendido hoy?']),
];
export const EMPLOYEE_ES: Catalog = OWNER_ES.filter((row) =>
  ['base.docs.search', 'customer.customer.create', 'customer.customer.list', 'sale.sale.list'].includes(row.name),
);
const OWNER_EN: Catalog = OWNER_ES.map((row) =>
  row.name === 'sale.sale.today' ? { ...row, asks: ['what did we take today?', 'today’s sales'] } : { ...row, asks: [] },
);
export const CATALOGS: Record<string, Catalog> = {
  [catalogKey('owner', 'en')]: OWNER_EN,
  [catalogKey('owner', 'es')]: OWNER_ES,
  [catalogKey('employee', 'es')]: EMPLOYEE_ES,
};

export const probe = (overrides: Partial<Probe> = {}): Probe => ({
  id: 'owner.es.sale.sale.today',
  app: 'sale',
  tool: 'sale.sale.today',
  role: 'owner',
  language: 'es',
  phrase: '¿y hoy qué tal vamos de caja?',
  expect: 'read',
  ...overrides,
});

export const executed = (name: string, kind: 'query' | 'command', outcome = 'ok', call = 'c1') => ({
  type: 'executed',
  call_id: call,
  name,
  app: name.split('.')[0],
  kind,
  outcome,
  code: '',
});

export function outcome(p: Probe, observed: Observed, overrides: Partial<ProbeOutcome> = {}): ProbeOutcome {
  return { probe: p, answer: 'Hoy llevas 120,00 €.', observed, decided: 'none', notices: [], screenshot: `/tmp/${p.id}.png`, problems: [], ...overrides };
}
