// `useLeaveGuard(dirty, question)`: leaving a page with unsaved changes asks `question` first, by the back arrow or any
// other way out of its route; with nothing unsaved it leaves at once.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { createMemoryHistory, createRouter, RouterView } from 'vue-router';
import { mount } from '@vue/test-utils';

import { useLeaveGuard } from './leave-guard';

const mocks = vi.hoisted(() => ({ confirm: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/components')>()),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));
afterEach(() => mocks.confirm.mockReset());

const QUESTION = { title: 'Discard the changes?', message: 'Not saved.', confirmLabel: 'Discard', cancelLabel: 'Keep editing' };

async function setup(dirty: boolean) {
  const state = ref(dirty);
  const exposed: { mayLeave?: () => Promise<boolean> } = {};
  const Editor = defineComponent({
    setup() {
      exposed.mayLeave = useLeaveGuard(state, () => QUESTION).mayLeave;
      return () => h('p', 'editor');
    },
  });
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/edit', component: Editor }, { path: '/list', component: { render: () => h('p', 'list') } }] });
  await router.push('/edit');
  const wrapper = mount(RouterView, { global: { plugins: [router] } });
  await router.isReady();
  return { state, router, wrapper, mayLeave: () => exposed.mayLeave!() };
}

describe('useLeaveGuard', () => {
  it('leaves at once with nothing unsaved', async () => {
    const s = await setup(false);
    await s.router.push('/list');
    expect(s.router.currentRoute.value.path).toBe('/list');
    expect(mocks.confirm).not.toHaveBeenCalled();
  });

  it('asks first with unsaved changes, stays on no and leaves on yes', async () => {
    const s = await setup(true);
    mocks.confirm.mockResolvedValue(false);
    await s.router.push('/list');
    expect(s.router.currentRoute.value.path).toBe('/edit');
    expect(mocks.confirm).toHaveBeenCalledWith({ ...QUESTION, tone: 'warning' });
    mocks.confirm.mockResolvedValue(true);
    await s.router.push('/list');
    expect(s.router.currentRoute.value.path).toBe('/list');
  });

  it('once the bar’s Back asked and the person chose to leave, the navigation it starts does not ask again', async () => {
    const s = await setup(true);
    mocks.confirm.mockResolvedValue(true);
    expect(await s.mayLeave()).toBe(true);
    mocks.confirm.mockClear();
    await s.router.push('/list');
    expect(s.router.currentRoute.value.path).toBe('/list');
    expect(mocks.confirm).not.toHaveBeenCalled();
  });

  it('gives the same question to whoever asks it before leaving by other means', async () => {
    const s = await setup(true);
    mocks.confirm.mockResolvedValue(true);
    expect(await s.mayLeave()).toBe(true);
    s.state.value = false;
    mocks.confirm.mockClear();
    expect(await s.mayLeave()).toBe(true);
    expect(mocks.confirm).not.toHaveBeenCalled();
  });
});
