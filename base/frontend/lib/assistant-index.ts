// What the assistant of the browser may call: the operations of the apps that are on, and the platform's. It is not
// filtered by permission: the API says no to what the person may not do. And the screens it may take the person to: the
// ones of their menu.
import type { AssistantBrowserContext } from '@erplora/ui/components';
import { isQueryRoute, type OperationRoutes } from '@erplora/ui/sdk';
import type { SessionMe } from '@erplora/ui/shell';

type Operations = AssistantBrowserContext['operations'];

export function operationsOf(routes: OperationRoutes, appsOn: readonly string[]): Operations {
  const apps = new Set(['base', ...appsOn]);
  return Object.keys(routes)
    .filter((name) => apps.has(name.split('.')[0]))
    .sort()
    .map((name) => ({ name, kind: isQueryRoute(routes[name]) ? 'query' : 'command', risk: null }));
}

/** A line per app, `customer: customer(list, create!); group(list)`: its operations by entity, with `!` on a write. */
export function operationIndex(operations: Operations): string {
  const apps = new Map<string, Map<string, string[]>>();
  for (const { name, kind } of operations) {
    const [app, entity, action] = name.split('.');
    const entities = apps.get(app) ?? new Map<string, string[]>();
    entities.set(entity, [...(entities.get(entity) ?? []), kind === 'query' ? action : `${action}!`]);
    apps.set(app, entities);
  }
  return [...apps]
    .map(([app, entities]) => `${app}: ${[...entities].map(([entity, actions]) => `${entity}(${actions.join(', ')})`).join('; ')}`)
    .join('\n');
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
