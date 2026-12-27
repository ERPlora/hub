import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { type Component, defineComponent, h } from 'vue';

import { lostFile, serverAnswers, serverSilent, stubReload } from '../__tests__/lost-file';
import { appComponent, loadedComponent, preloaded } from './app-components';

describe('appComponent', () => {
  it('loads a component of an app by its file name', async () => {
    const loader = appComponent('demo', 'ItemStats');
    expect(loader).toBeTypeOf('function');
    expect((await loader!()).default).toBeTruthy();
  });

  it('has none for a name its app does not have, nor for another app’s', () => {
    expect(appComponent('demo', 'Nope')).toBeUndefined();
    expect(appComponent('printing', 'ItemStats')).toBeUndefined();
  });

  it('never follows a path', () => {
    expect(appComponent('demo', '../components/ItemStats')).toBeUndefined();
    expect(appComponent('demo/frontend/components', 'ItemStats')).toBeUndefined();
  });
});

describe('loadedComponent', () => {
  const Probe = defineComponent({ props: { id: { type: String, default: '' } }, setup: (props) => () => h('p', `probe ${props.id}`) });
  /** Where it is mounted: inside a parent, as a page mounts it. In development Vue rethrows what a loader that fails
   *  rejects with; the app's error handler takes it, as the browser's console does in the hub. */
  const within = (component: Component | null, props: Record<string, unknown> = {}) =>
    mount(() => h(component!, props), { global: { config: { errorHandler: () => undefined } } });

  it('mounts what the loader brings, once it arrives', async () => {
    const wrapper = within(loadedComponent(() => Promise.resolve({ default: Probe }), () => undefined), { id: 'i1' });
    await flushPromises();
    expect(wrapper.text()).toBe('probe i1');
  });

  it('is none without a loader: the app has no such component', () => {
    expect(loadedComponent(appComponent('demo', 'Nope'), () => undefined)).toBeNull();
  });

  it('hands a component loaded ahead itself: it paints in the same render as the screen around it, with no task between', async () => {
    const loader = vi.fn(() => Promise.resolve({ default: Probe }));
    await preloaded(loader);
    const component = loadedComponent(loader, () => undefined);
    expect(component).toBe(Probe);
    expect(within(component, { id: 'i2' }).text()).toBe('probe i2');
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('a component whose code did not arrive ahead loads again at render, and says so if it fails again', async () => {
    const loader = vi.fn(() => Promise.reject(new Error('the chunk did not arrive')));
    await expect(preloaded(loader)).rejects.toThrow('the chunk did not arrive');
    const failed = vi.fn();
    within(loadedComponent(loader, failed));
    await flushPromises();
    expect(loader).toHaveBeenCalledTimes(2);
    expect(failed).toHaveBeenCalledWith(new Error('the chunk did not arrive'), expect.any(Function));
  });

  it('says so when the code does not arrive, and renders nothing', async () => {
    const failed = vi.fn();
    const wrapper = within(loadedComponent(() => Promise.reject(new Error('the chunk did not arrive')), failed));
    await flushPromises();
    expect(failed).toHaveBeenCalledWith(new Error('the chunk did not arrive'), expect.any(Function));
    expect(wrapper.text()).toBe('');
  });

  // After a deploy the open page still asks for the old file of the piece, and the server no longer has it (a 404).
  describe('its file is gone after a deploy', () => {
    const FILE = 'http://localhost/static/spa/assets/TipStep-Bx1kQ2.js';
    const gone = () => Promise.reject(lostFile(FILE));

    afterEach(() => {
      vi.unstubAllGlobals();
      sessionStorage.clear();
    });

    it('loads the page again, with the new version, once the server answers for that file, and says nothing', async () => {
      const fetch = serverAnswers(404);
      const reload = stubReload();
      const failed = vi.fn();
      within(loadedComponent(gone, failed));
      await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce());
      expect(fetch).toHaveBeenCalledWith(FILE, expect.objectContaining({ method: 'HEAD' }));
      expect(failed).not.toHaveBeenCalled();
    });

    it('without an answer from the server it says so, and loading it again loads the page once the server answers', async () => {
      const fetch = serverSilent();
      const reload = stubReload();
      const failed = vi.fn();
      within(loadedComponent(gone, failed));
      await vi.waitFor(() => expect(failed).toHaveBeenCalledOnce());
      expect(reload).not.toHaveBeenCalled();
      const [, loadAgain] = failed.mock.calls[0] as [unknown, () => Promise<boolean>];
      await expect(loadAgain()).resolves.toBe(false);
      expect(reload).not.toHaveBeenCalled();
      fetch.mockResolvedValue({ status: 200 } as Response);
      await expect(loadAgain()).resolves.toBe(true);
      expect(reload).toHaveBeenCalledOnce();
    });

    /** The piece of `loader` mounted in a page of its own, and what its screen heard. */
    function mounted(loader: () => Promise<never> = gone) {
      const failed = vi.fn();
      within(loadedComponent(loader, failed));
      return failed;
    }

    it('a file still gone in the page loaded again does not load it once more: it says so, and loading it again is left to the person', async () => {
      serverAnswers(404);
      const reload = stubReload();
      mounted();
      await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce());

      // The page loaded again asks for the same file, and it is still not there: no deploy took it away.
      const failed = mounted();
      await vi.waitFor(() => expect(failed).toHaveBeenCalledOnce());
      expect(reload).toHaveBeenCalledOnce();
      const loadAgain = failed.mock.calls[0][1] as () => Promise<boolean>;
      await expect(loadAgain()).resolves.toBe(true);
      expect(reload).toHaveBeenCalledTimes(2);

      // Another file gone later, after another deploy, loads the page again.
      mounted(() => Promise.reject(lostFile('http://localhost/static/spa/assets/TipStep-Zq8LmP.js')));
      await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(3));
    });

    it('a file that could not load the page again, with no answer from the server, does once the server answers', async () => {
      const fetch = serverSilent();
      const reload = stubReload();
      const failed = mounted();
      await vi.waitFor(() => expect(failed).toHaveBeenCalledOnce());
      fetch.mockResolvedValue({ status: 404 } as Response);
      mounted();
      await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce());
    });

    it('a piece whose own code fails never loads the page by itself', async () => {
      serverAnswers(200);
      const reload = stubReload();
      const failed = vi.fn();
      within(loadedComponent(() => Promise.reject(new Error('the chunk did not arrive')), failed));
      await vi.waitFor(() => expect(failed).toHaveBeenCalledOnce());
      expect(reload).not.toHaveBeenCalled();
    });
  });
});
