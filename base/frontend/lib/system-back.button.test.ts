// BASE-F05 — Android's Back button on the installed app: what a press does once nothing is open, how the shell takes
// the button and lets it go, and the layers end to end on the real document.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SHELL_BACK_EVENT } from '@erplora/ui/shell';

import { type BackOutcome, installSystemBackButton } from './system-back';
import {
  type FakeMenu,
  type FakeOverlay,
  freshEachTest,
  openMenu,
  presentOverlay,
  screen,
} from '../__tests__/system-back-layers';

freshEachTest();

type BackHandler = (payload: unknown) => void | Promise<void>;

/** The installed app's bridge as `withGlobalTauri` exposes it: only what the shell uses. */
function fakeTauri(opts: { refuses?: boolean; leaveApp?: () => Promise<unknown> } = {}) {
  const state: { handler?: BackHandler; unregister: ReturnType<typeof vi.fn> } = { unregister: vi.fn(async () => undefined) };
  const addPluginListener = vi.fn(async (_plugin: string, _event: string, handler: BackHandler) => {
    if (opts.refuses) throw new Error('plugin app not found');
    state.handler = handler;
    return { unregister: state.unregister };
  });
  const invoke = vi.fn(async (command: string) => {
    if (command === 'plugin:erplora-android|leave_app') return (opts.leaveApp ?? (async () => null))();
    return null;
  });
  const win = Object.assign(new EventTarget(), { __TAURI__: { core: { invoke, addPluginListener } } }) as unknown as Window;
  return { win, state, addPluginListener, invoke };
}

describe('installSystemBackButton (the Android button)', () => {
  function setup(opts: { outcome?: BackOutcome; back?: HTMLElement | null; home?: boolean; leaveApp?: () => Promise<unknown> } = {}) {
    const tauri = fakeTauri({ leaveApp: opts.leaveApp });
    const closeTop = vi.fn(async () => opts.outcome ?? 'none');
    const goHome = vi.fn();
    const back = opts.back ?? null;
    const install = () =>
      installSystemBackButton({ win: tauri.win, closeTop, screenBack: () => back, atHome: () => opts.home ?? false, goHome });
    return { ...tauri, closeTop, goHome, install };
  }

  const leftTheApp = (invoke: ReturnType<typeof vi.fn>) =>
    invoke.mock.calls.some(([command]) => command === 'plugin:erplora-android|leave_app');

  it('takes the button: listens to the `app` plugin\'s `back-button`', async () => {
    const t = setup();

    await expect(t.install()).resolves.toBeTypeOf('function');
    expect(t.addPluginListener).toHaveBeenCalledWith('app', 'back-button', expect.any(Function));
  });

  it('with something open: closes it and stays — no screen Back, no Home, no leaving', async () => {
    const back = document.createElement('button');
    const click = vi.spyOn(back, 'click');
    const t = setup({ outcome: 'closed', back });
    await t.install();

    await t.state.handler!({});

    expect(t.closeTop).toHaveBeenCalledTimes(1);
    expect(click).not.toHaveBeenCalled();
    expect(t.goHome).not.toHaveBeenCalled();
    expect(leftTheApp(t.invoke)).toBe(false);
  });

  it('a layer that holds the press: nothing else happens', async () => {
    const t = setup({ outcome: 'held', home: true });
    await t.install();

    await t.state.handler!({});

    expect(t.goHome).not.toHaveBeenCalled();
    expect(leftTheApp(t.invoke)).toBe(false);
  });

  it('on a detail view with nothing open: the screen\'s own Back', async () => {
    const back = document.createElement('button');
    const click = vi.spyOn(back, 'click');
    const t = setup({ back });
    await t.install();

    await t.state.handler!({});

    expect(click).toHaveBeenCalledTimes(1);
    expect(t.goHome).not.toHaveBeenCalled();
    expect(leftTheApp(t.invoke)).toBe(false);
  });

  it('on the root of an app with nothing open: Home, with history behind or not', async () => {
    const t = setup();
    await t.install();

    await t.state.handler!({ canGoBack: false });
    await t.state.handler!({ canGoBack: true });

    expect(t.goHome).toHaveBeenCalledTimes(2);
    expect(leftTheApp(t.invoke)).toBe(false);
  });

  it('on Home with nothing open: leaves the app, like the system Back on the start screen', async () => {
    const t = setup({ home: true });
    await t.install();

    await t.state.handler!({ canGoBack: true });

    expect(t.invoke).toHaveBeenCalledWith('plugin:erplora-android|leave_app');
    expect(t.goHome).not.toHaveBeenCalled();
  });

  it('an app build without `leave_app` hands the button back to Tauri instead of leaving it dead', async () => {
    // The page ships with the Hub, the APK with the store: an older app may lack the command. Once the listener is
    // gone Tauri's own Back runs again.
    const t = setup({ home: true, leaveApp: async () => Promise.reject(new Error('command leave_app not found')) });
    const release = await t.install();

    await expect(t.state.handler!({})).resolves.toBeUndefined();
    expect(t.state.unregister).toHaveBeenCalledTimes(1);

    // Already handed back: the person signing out later lets go of nothing more.
    release!();
    expect(t.state.unregister).toHaveBeenCalledTimes(1);
  });

  it('never navigates on its own on a press: the screen\'s Back and Home are the shell\'s', async () => {
    const pushState = vi.spyOn(window.history, 'pushState');
    const historyBack = vi.spyOn(window.history, 'back');
    const t = setup();
    await t.install();

    await t.state.handler!({});

    expect(pushState).not.toHaveBeenCalled();
    expect(historyBack).not.toHaveBeenCalled();
    pushState.mockRestore();
    historyBack.mockRestore();
  });

  it('unregisters the listener when the page goes away', async () => {
    const t = setup();
    await t.install();

    t.win.dispatchEvent(new Event('pagehide'));

    expect(t.state.unregister).toHaveBeenCalledTimes(1);
  });

  it('lets go of the button when the shell asks (the person signs out), once', async () => {
    const t = setup();
    const release = await t.install();

    release!();
    t.win.dispatchEvent(new Event('pagehide'));

    expect(t.state.unregister).toHaveBeenCalledTimes(1);
  });

  it('outside the installed app (no Tauri global) registers nothing', async () => {
    const win = Object.assign(new EventTarget(), {}) as unknown as Window;

    await expect(installSystemBackButton({ win, atHome: () => false, goHome: vi.fn() })).resolves.toBeNull();
  });

  it('where the app refuses the listener it does not throw, and says so in the console', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const t = fakeTauri({ refuses: true });

    await expect(installSystemBackButton({ win: t.win, atHome: () => false, goHome: vi.fn() })).resolves.toBeNull();
    expect(t.addPluginListener).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith('base: the app did not hand over its Back button', expect.any(Error));
    warn.mockRestore();
  });
});

// The layers end to end on the real document and window (`window.__TAURI__` as the installed app puts it), every
// default in place: what is open is closed first, and only an empty screen moves. The shell's barrel registers Ionic's
// elements, which park an inline overlay hidden once they upgrade: each screen is arranged right before the press.
describe('a press on the real document, layer by layer', () => {
  type TauriWindow = { __TAURI__?: unknown };
  let release: (() => void) | null = null;

  afterEach(() => {
    release?.();
    release = null;
    delete (window as TauriWindow).__TAURI__;
  });

  async function press(arrange: () => void, opts: { home?: boolean } = {}) {
    const tauri = fakeTauri();
    (window as TauriWindow).__TAURI__ = (tauri.win as unknown as TauriWindow).__TAURI__;
    const goHome = vi.fn();
    release = await installSystemBackButton({ atHome: () => opts.home ?? false, goHome });
    arrange();
    await tauri.state.handler!({});
    return { goHome, left: tauri.invoke.mock.calls.some(([command]) => command === 'plugin:erplora-android|leave_app') };
  }

  it('the «My apps» sheet open on the root of an app: the sheet closes, the screen stays', async () => {
    let sheet: FakeOverlay | undefined;
    const { goHome, left } = await press(() => {
      screen();
      sheet = presentOverlay('ion-modal');
    });

    expect(sheet!.dismiss).toHaveBeenCalledWith(undefined, 'backdrop');
    expect(goHome).not.toHaveBeenCalled();
    expect(left).toBe(false);
  });

  it('a dialog that cannot be dismissed: the screen stays, even on Home', async () => {
    let alert: FakeOverlay | undefined;
    const { goHome, left } = await press(
      () => {
        screen();
        alert = presentOverlay('ion-alert', { backdropDismiss: false });
      },
      { home: true },
    );

    expect(alert!.dismiss).not.toHaveBeenCalled();
    expect(goHome).not.toHaveBeenCalled();
    expect(left).toBe(false);
  });

  it('the drawer open: it closes, the screen stays', async () => {
    let menu: FakeMenu | undefined;
    const { goHome } = await press(() => {
      screen();
      menu = openMenu();
    });

    expect(menu!.close).toHaveBeenCalledTimes(1);
    expect(goHome).not.toHaveBeenCalled();
  });

  it('an app with its own sheet open says so with `erplora:back`: the screen stays', async () => {
    const onBack = (event: Event) => event.preventDefault();
    window.addEventListener(SHELL_BACK_EVENT, onBack);
    try {
      const { goHome, left } = await press(() => screen());

      expect(goHome).not.toHaveBeenCalled();
      expect(left).toBe(false);
    } finally {
      window.removeEventListener(SHELL_BACK_EVENT, onBack);
    }
  });

  it('a detail view: its topbar Back', async () => {
    let click: ReturnType<typeof vi.spyOn> | undefined;
    const { goHome } = await press(() => {
      click = vi.spyOn(screen({ back: true })!, 'click');
    });

    expect(click).toHaveBeenCalledTimes(1);
    expect(goHome).not.toHaveBeenCalled();
  });

  it('the root of an app: Home', async () => {
    const { goHome, left } = await press(() => screen());

    expect(goHome).toHaveBeenCalledTimes(1);
    expect(left).toBe(false);
  });

  it('Home: out of the app', async () => {
    const { goHome, left } = await press(() => screen(), { home: true });

    expect(goHome).not.toHaveBeenCalled();
    expect(left).toBe(true);
  });

  it('Home, with the screen it came from still leaving: out of the app, never that screen\'s Back', async () => {
    let click: ReturnType<typeof vi.spyOn> | undefined;
    const { goHome, left } = await press(
      () => {
        click = vi.spyOn(screen({ back: true })!, 'click');
        screen();
      },
      { home: true },
    );

    expect(click).not.toHaveBeenCalled();
    expect(goHome).not.toHaveBeenCalled();
    expect(left).toBe(true);
  });

  it('while one screen gives way to another (both on view), the press holds: neither Back, nor Home', async () => {
    const clicks: ReturnType<typeof vi.spyOn>[] = [];
    const { goHome, left } = await press(() => {
      clicks.push(vi.spyOn(screen({ back: true })!, 'click'), vi.spyOn(screen({ back: true })!, 'click'));
    });

    for (const click of clicks) expect(click).not.toHaveBeenCalled();
    expect(goHome).not.toHaveBeenCalled();
    expect(left).toBe(false);
  });
});
