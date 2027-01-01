import { createShellSession, resolveIcon, type SessionMe, SESSION_KEY } from '@erplora/ui/shell';
import { LIVE_CLIENT_KEY } from '@erplora/ui/sdk';
import { mount } from '@vue/test-utils';
import { defineComponent, h, type MaybeRefOrGetter, ref, toValue } from 'vue';
import { afterEach, describe, expect, it } from 'vitest';

import { OPERATION_ROUTES } from '../../../frontend/generated/operation-routes';
import { createTestClient, flush, resultFrame } from '../../../packages/ui/src/sdk/__tests__/live-harness';
import { EMPLOYEE, OWNER } from '../__tests__/mount-base';
import { shellSidebar, SIDEBAR, useApiDocsShown } from './sidebar';

/** Runs `visible` in a component's setup, as the shell does, and reads its value. */
function probe(visible: () => MaybeRefOrGetter<boolean>, me: SessionMe | undefined) {
  const harness = createTestClient({ routes: OPERATION_ROUTES });
  const session = ref<SessionMe | undefined>(me);
  let value: MaybeRefOrGetter<boolean> = false;
  const wrapper = mount(
    defineComponent({
      setup() {
        value = visible();
        return () => h('div');
      },
    }),
    {
      global: {
        provide: {
          [SESSION_KEY as symbol]: createShellSession(session, ref('live')),
          [LIVE_CLIENT_KEY as symbol]: harness.client,
        },
      },
    },
  );
  return { ...harness, session, wrapper, shown: () => toValue(value) };
}

const subscriptions = (client: ReturnType<typeof createTestClient>['client']) => client.stream.subscriptions('base.api_doc.settings');

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
});

const withPermissions = (...permissions: string[]): SessionMe => ({ ...EMPLOYEE, permissions });

/** The shell's entry `id`, as `shellSidebar` hands it over. */
function shellEntry(id: string) {
  const entry = shellSidebar(SIDEBAR).groups.flat().find((item) => item.id === id);
  if (!entry?.visible) throw new Error(`no entry ${id} with its visible`);
  return { ...entry, visible: entry.visible };
}

describe('SIDEBAR', () => {
  it("declares the platform's entries in two groups and the Agent under Employees, each with the permission its screen asks", () => {
    const declared = SIDEBAR.groups.map((group) => group.map(({ id, to, permission }) => `${id} ${to} ${permission}`));
    expect(declared).toEqual([
      ['employees /employees base.view_home', 'agent /agent agent.view', 'files /files base.view_files'],
      ['apps /apps base.view_home', 'system /system base.administer_hub', 'api /api-docs base.view_home', 'settings /settings base.view_home'],
    ]);
    for (const item of SIDEBAR.groups.flat()) {
      expect(item.labelKey, item.id).toBe(item.id === 'agent' ? 'base.sidebar.agent' : `sidebar.${item.id}`);
      expect(resolveIcon(item.icon), item.id).toBeDefined();
    }
  });

  it('only «API» waits for something besides its permission: the documentation shown', () => {
    const waiting = SIDEBAR.groups.flat().filter((item) => item.shownWhile);
    expect(waiting.map((item) => [item.id, item.shownWhile])).toEqual([['api', useApiDocsShown]]);
  });
});

describe('shellSidebar', () => {
  it("hands the shell each entry as it is, with a `visible` in place of its permission", () => {
    const groups = shellSidebar(SIDEBAR).groups;
    expect(groups.map((group) => group.map((item) => item.id))).toEqual([
      ['employees', 'agent', 'files'],
      ['apps', 'system', 'api', 'settings'],
    ]);
    for (const item of groups.flat()) {
      expect(item, item.id).not.toHaveProperty('permission');
      expect(item, item.id).not.toHaveProperty('shownWhile');
      expect(typeof item.visible, item.id).toBe('function');
    }
    expect(groups[0]![2]).toMatchObject({ id: 'files', labelKey: 'sidebar.files', icon: 'ion:folder-outline', to: '/files' });
  });

  it('shows each entry to whoever holds the permission its screen asks, and to nobody else', () => {
    expect(probe(shellEntry('system').visible, OWNER).shown()).toBe(true);
    expect(probe(shellEntry('system').visible, EMPLOYEE).shown()).toBe(false);
    expect(probe(shellEntry('settings').visible, EMPLOYEE).shown()).toBe(true);
    expect(probe(shellEntry('files').visible, withPermissions('base.view_files')).shown()).toBe(true);
    expect(probe(shellEntry('files').visible, withPermissions('base.view_home')).shown()).toBe(false);
    expect(probe(shellEntry('settings').visible, undefined).shown()).toBe(false);
    expect(probe(shellEntry('agent').visible, withPermissions('base.view_home', 'agent.view')).shown()).toBe(true);
    expect(probe(shellEntry('agent').visible, EMPLOYEE).shown()).toBe(false);
  });

  it('follows the session: the permission given or taken away shows or hides it at once', () => {
    const p = probe(shellEntry('system').visible, EMPLOYEE);
    expect(p.shown()).toBe(false);
    p.session.value = OWNER;
    expect(p.shown()).toBe(true);
    p.session.value = EMPLOYEE;
    expect(p.shown()).toBe(false);
  });

  it('shows «API» only with both: its permission and the documentation shown', async () => {
    const shownWith = async (me: SessionMe, docsEnabled: boolean) => {
      const p = probe(shellEntry('api').visible, me);
      mounted.push(p.wrapper);
      const call = await p.goLive();
      call.push(resultFrame(subscriptions(p.client)[0]!.id, { docs_enabled: docsEnabled, mcp_enabled: false, can_change: false }, 1));
      await flush();
      return p.shown();
    };
    expect(await shownWith(OWNER, true)).toBe(true);
    expect(await shownWith(OWNER, false)).toBe(false);
    expect(await shownWith(withPermissions('base.view_files'), true)).toBe(false);
  });
});

describe('useApiDocsShown', () => {
  it('shows «API» while the documentation is shown, and hides it when it is hidden again, live', async () => {
    const p = probe(useApiDocsShown, OWNER);
    mounted.push(p.wrapper);
    expect(p.shown()).toBe(false);
    expect(subscriptions(p.client).map((sub) => sub.params)).toEqual([{}]);
    const call = await p.goLive();
    const id = subscriptions(p.client)[0]!.id;
    call.push(resultFrame(id, { docs_enabled: true, mcp_enabled: false, can_change: true }, 1));
    await flush();
    expect(p.shown()).toBe(true);
    call.push(resultFrame(id, { docs_enabled: false, mcp_enabled: false, can_change: true }, 2));
    await flush();
    expect(p.shown()).toBe(false);
  });

  it('without a session it asks nothing (the live stream refuses whoever is not signed in) and shows nothing', async () => {
    const p = probe(useApiDocsShown, undefined);
    mounted.push(p.wrapper);
    expect(subscriptions(p.client)).toHaveLength(0);
    expect(p.shown()).toBe(false);
    p.session.value = OWNER;
    await flush();
    expect(subscriptions(p.client)).toHaveLength(1);
    p.session.value = undefined;
    await flush();
    expect(subscriptions(p.client)).toHaveLength(0);
    expect(p.shown()).toBe(false);
  });

  it('leaves the subscription when the menu goes', async () => {
    const p = probe(useApiDocsShown, OWNER);
    p.wrapper.unmount();
    await flush();
    expect(subscriptions(p.client)).toHaveLength(0);
  });
});
