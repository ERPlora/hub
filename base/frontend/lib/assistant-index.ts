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

/** The operation the model means: a name copied from the index may bring the `!` that marks a write. */
export function operationNamed(name: unknown): string {
  return String(name).replace(/!$/, '');
}

/** A line per screen, `/reservation/reservations — Reservas`; the menu only has the ones the person may open. */
export function screenIndex(menu: SessionMe['menu']): string {
  const lines = menu.flatMap(({ items }) => items.map(({ path, label }) => `${path} — ${label}`));
  return lines.length ? ['Screens:', ...lines].join('\n') : '';
}
