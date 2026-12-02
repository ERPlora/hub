// `useLeaveGuard(dirty)`: leaving the editor with unsaved changes asks first, by the bar's Back or any other way out
// of the page; with nothing unsaved it leaves.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { createMemoryHistory, createRouter, RouterView } from 'vue-router';

import { mountFlow, mountInShell, OWNER } from '../__tests__/mount-flow';
import { useLeaveGuard } from './useLeaveGuard';

const mocks = vi.hoisted(() => ({ confirm: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/components')>()),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));
afterEach(() => mocks.confirm.mockReset());

/** The editor's page as far as the guard goes: whether something is unsaved, and the question Back asks. */
const editor = { dirty: ref(false), mayLeave: (): Promise<boolean> => Promise.resolve(true) };
const Editor = defineComponent({
  setup() {
    editor.mayLeave = useLeaveGuard(editor.dirty).mayLeave;
    return () => h('p');
  },
});

async function setup(dirty: boolean) {
  editor.dirty.value = dirty;
  await mountFlow(Editor);
  return { state: editor.dirty, mayLeave: editor.mayLeave };
}

describe('useLeaveGuard', () => {
  it('leaves at once with nothing unsaved', async () => {
    const s = await setup(false);
    expect(await s.mayLeave()).toBe(true);
    expect(mocks.confirm).not.toHaveBeenCalled();
  });

  it('asks first with unsaved changes, and stays when the answer is no', async () => {
    const s = await setup(true);
    mocks.confirm.mockResolvedValue(false);
    expect(await s.mayLeave()).toBe(false);
    expect(mocks.confirm).toHaveBeenCalledWith({
      title: 'Leave without saving?',
      message: 'The changes you made will be lost.',
      tone: 'warning',
      confirmLabel: 'Leave',
      cancelLabel: 'Stay',
    });
    mocks.confirm.mockResolvedValue(true);
    expect(await s.mayLeave()).toBe(true);
  });
});

describe('useLeaveGuard on the page of a route', () => {
  async function onRoute(dirty: boolean) {
    editor.dirty.value = dirty;
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/flow/automations', component: { render: () => h('div') } },
        { path: '/flow/automations/new', component: Editor },
      ],
    });
    const app = { path: '/flow/automations/new', session: OWNER, messages: { en: {}, es: {} }, router };
    await mountInShell(RouterView, {}, app);
    return { router, mayLeave: () => editor.mayLeave() };
  }

  it('another way out of the page asks first, and stays when the answer is no', async () => {
    const s = await onRoute(true);
    mocks.confirm.mockResolvedValue(false);
    await s.router.push('/flow/automations');
    expect(mocks.confirm).toHaveBeenCalledOnce();
    expect(s.router.currentRoute.value.path).toBe('/flow/automations/new');
  });

  it('once Back asked and the answer was to leave, it leaves without asking twice', async () => {
    const s = await onRoute(true);
    mocks.confirm.mockResolvedValue(true);
    expect(await s.mayLeave()).toBe(true);
    await s.router.push('/flow/automations');
    expect(mocks.confirm).toHaveBeenCalledOnce();
    expect(s.router.currentRoute.value.path).toBe('/flow/automations');
  });

  /** A way out the person said yes to, called off by something else (the page stays, as Ionic keeps it), then another. */
  async function leaveTwice(s: Awaited<ReturnType<typeof onRoute>>): Promise<void> {
    const stop = s.router.beforeEach(() => false);
    await s.router.push('/flow/automations');
    stop();
    await s.router.push('/flow/automations');
  }

  it("Back's answer counts for one way out: if the page is still there, the next one asks again", async () => {
    const s = await onRoute(true);
    mocks.confirm.mockResolvedValue(true);
    await s.mayLeave();
    await leaveTwice(s);
    expect(mocks.confirm).toHaveBeenCalledTimes(2);
  });

  it('an answer given to another way out counts for that one alone', async () => {
    const s = await onRoute(true);
    mocks.confirm.mockResolvedValue(true);
    await leaveTwice(s);
    expect(mocks.confirm).toHaveBeenCalledTimes(2);
  });
});
