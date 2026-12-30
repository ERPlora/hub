// What the assistant of the browser may call: the operations of the apps that are on, and the platform's. It is not
// filtered by permission: the API says no to what the person may not do.
import type { AssistantBrowserContext } from '@erplora/ui/components';
import { isQueryRoute, type OperationRoutes } from '@erplora/ui/sdk';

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
