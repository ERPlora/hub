// The pieces the apps put on the toolbar of every list (`table_tools` of their AppConfig, in `hub-home`), as the shell
// hands them to each table: those of the apps on in the business, for whoever holds their permission, read again as
// the session changes, each the same component every time so a table never mounts it twice.
import { createShellSession, type SessionMe } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';
import { type Component, ref } from 'vue';

import { type DeclaredTableTool, tableTools } from './table-tools';

const ANALYZE: Component = { name: 'AnalyzePiece', render: () => null };
const LABEL: Component = { name: 'LabelPiece', render: () => null };
const DECLARED: DeclaredTableTool[] = [
  { app: 'reports', component: 'AnalyzeButton', permission: 'reports.manage' },
  { app: 'printing', component: 'LabelButton', permission: null },
];
const LOADERS: Record<string, () => Promise<{ default: Component }>> = {
  'reports/AnalyzeButton': () => Promise.resolve({ default: ANALYZE }),
  'printing/LabelButton': () => Promise.resolve({ default: LABEL }),
};
const load = (app: string, name: string) => LOADERS[`${app}/${name}`];

function me(apps: Record<string, 'on' | 'off' | 'activating'>, permissions: string[]): SessionMe {
  return {
    user: { id: 'u1', label: 'Ana' },
    scope: { kind: 'host', key: 'bar' },
    permissions,
    menu: [],
    apps: Object.entries(apps).map(([label, state]) => ({ label, state })),
    language: 'en',
  } as unknown as SessionMe;
}

function pieces(session = ref<SessionMe | undefined>(me({ reports: 'on', printing: 'on' }, ['reports.manage']))) {
  const tools = tableTools(createShellSession(session, ref('live')), DECLARED, load);
  return { session, tools };
}

describe('tableTools', () => {
  it('hands each table the pieces of the apps on, for whoever holds their permission', () => {
    const { tools } = pieces();
    expect(tools()).toHaveLength(2);
  });

  it('leaves out the piece of an app off or still getting its tables, and one whose permission the person lacks', () => {
    const { session, tools } = pieces();
    session.value = me({ reports: 'off', printing: 'activating' }, ['reports.manage']);
    expect(tools()).toEqual([]);
    session.value = me({ reports: 'on', printing: 'on' }, []);
    expect(tools()).toHaveLength(1);
  });

  it('has none before the session is known', () => {
    expect(pieces(ref(undefined)).tools()).toEqual([]);
  });

  it('gives a piece as the same component every time', () => {
    const { tools } = pieces();
    expect(tools()[0]).toBe(tools()[0]);
  });

  it('a piece whose component its app does not have is left out, and said', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const tools = tableTools(createShellSession(ref(me({ reports: 'on' }, ['reports.manage'])), ref('live')), [
      { app: 'reports', component: 'Gone', permission: null },
    ], load);
    expect(tools()).toEqual([]);
    expect(error).toHaveBeenCalledWith('hub: reports has no component Gone for the toolbar of the lists');
  });
});
