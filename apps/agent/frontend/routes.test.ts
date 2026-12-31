import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RouteComponent } from 'vue-router';
import { describe, expect, it, vi } from 'vitest';

import { appMenu } from '../../../base/frontend/__tests__/app-menu';
import { SIDEBAR } from '../../../base/frontend/lib/sidebar';
import routes from './routes';

vi.mock('./pages/AgentPage.vue', () => ({ default: { name: 'AgentPage' } }));

const HERE = dirname(fileURLToPath(import.meta.url));

describe('agent routes', () => {
  it('has one screen, behind a session: the one its menu and the side menu open', () => {
    expect(routes.map((route) => [route.path, route.meta?.auth])).toEqual([['/agent', true]]);
    expect(appMenu('agent').map((entry) => entry.path)).toEqual(['/agent']);
    const entry = SIDEBAR.groups.flat().find((item) => item.id === 'agent');
    expect([entry?.to, entry?.icon, entry?.permission]).toEqual(['/agent', appMenu('agent')[0].icon, appMenu('agent')[0].permission]);
  });

  it('loads its page on demand', async () => {
    const loader = routes[0].component as () => Promise<{ default: RouteComponent }>;
    expect((await loader()).default).toEqual({ name: 'AgentPage' });
  });

  it('imports types only because the shell reads every route eagerly', () => {
    const source = readFileSync(join(HERE, 'routes.ts'), 'utf8');
    expect([...source.matchAll(/^import\s+(?!type\b).*$/gm)]).toEqual([]);
  });
});
