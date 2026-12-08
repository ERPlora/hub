// The pieces the apps put on the toolbar of every list (`table_tools` of their AppConfig, `base/table_tools.py`, in
// the page's `hub-home`), as the shell hands them to each table with a list query (`createShell({ chrome: { tableTools
// } })`): those of the apps on in the business, for whoever holds their permission. The table reads them inside a
// computed, so they follow the session as an app is turned on or a role changes. Each is the same component every
// time, loaded on demand as the Home's panels are (`app-components.ts`).
import type { ShellSession } from '@erplora/ui/shell';
import type { Component } from 'vue';

import { appComponent, type ComponentLoader, loadedComponent } from './app-components';

export interface DeclaredTableTool {
  app: string;
  component: string;
  permission: string | null;
}

type Load = (app: string, name: string) => ComponentLoader | undefined;

/** What the shell calls for the pieces of a table now. */
export function tableTools(session: ShellSession, declared: readonly DeclaredTableTool[], load: Load = appComponent): () => Component[] {
  const pieces = new Map<string, Component | null>();
  const piece = (tool: DeclaredTableTool): Component | null => {
    const key = `${tool.app}/${tool.component}`;
    if (!pieces.has(key)) {
      const loader = load(tool.app, tool.component);
      if (!loader) console.error(`hub: ${tool.app} has no component ${tool.component} for the toolbar of the lists`);
      pieces.set(key, loadedComponent(loader, (error) => console.error(`hub: ${key} did not load`, error)));
    }
    return pieces.get(key) ?? null;
  };
  return () => {
    const on = new Set((session.me.value?.apps ?? []).filter((app) => app.state === 'on').map((app) => app.label));
    return declared
      .filter((tool) => on.has(tool.app) && (tool.permission === null || session.can(tool.permission)))
      .map(piece)
      .filter((component): component is Component => component !== null);
  };
}
