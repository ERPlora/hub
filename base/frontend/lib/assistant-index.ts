// What the assistant of the browser may call: the operations of the index the server tells, which has the platform's and
// those of the apps that are on. It is not filtered by permission: the API says no to what the person may not do. And the
// screens it may take the person to: the ones of their menu.
import type { AssistantBrowserContext } from '@erplora/ui/components';
import type { SessionMe } from '@erplora/ui/shell';

export type Operations = AssistantBrowserContext['operations'];

const APP = /^(\w+): (.+)$/gm;
const ENTITY = /(\w+)\(([^)]*)\)/g;

/** The operations of `index`, a line per app as `customer: customer(list, create!); group(list) [help]`, where `!` marks a
 *  write. */
export function operationsIn(index: string): Operations {
  return [...index.matchAll(APP)].flatMap(([, app, entities]) =>
    [...entities.matchAll(ENTITY)].flatMap(([, entity, actions]) =>
      actions.split(', ').map((action) => ({
        name: `${app}.${entity}.${action.replace('!', '')}`,
        kind: action.endsWith('!') ? ('command' as const) : ('query' as const),
        risk: null,
      })),
    ),
  );
}

/** The operation of the index the model means: its name may bring the `!` that marks a write, or lack its app or its
 *  entity when it can only be one. */
export function operationNamed(name: unknown, operations: readonly { name: string }[]): string {
  const said = String(name).replace(/!$/, '');
  const [app, action, more] = said.split('.');
  if (!action || more !== undefined) return said;
  const names = operations.map((operation) => operation.name);
  const noApp = names.filter((one) => one.endsWith(`.${said}`));
  const noEntity = names.filter((one) => one.startsWith(`${app}.`) && one.split('.')[2] === action);
  if (noApp.length === 1 && noEntity.includes(noApp[0])) return noApp[0];
  const candidates = [...new Set([...noApp, ...noEntity])].sort();
  if (candidates.length > 1) throw new Error(`"${said}" may be ${candidates.join(', ')}: nothing was done. Give the full name of one.`);
  return candidates[0] ?? said;
}

/** A line per screen, `/reservation/reservations — Reservas`; the menu only has the ones the person may open. */
export function screenIndex(menu: SessionMe['menu']): string {
  const lines = menu.flatMap(({ items }) => items.map(({ path, label }) => `${path} — ${label}`));
  return lines.length ? ['Screens:', ...lines].join('\n') : '';
}
