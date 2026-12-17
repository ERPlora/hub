// Which copy of the Hub this is: a browser at once; the installed app once it says where its binary came from.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { appDistribution, forgetAppDistribution } from './app-distribution';

type Invoke = (command: string, args?: unknown) => Promise<unknown>;
const app = (invoke: Invoke) => ({ __TAURI__: { core: { invoke } } });
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => {
  forgetAppDistribution();
  vi.restoreAllMocks();
});

describe('appDistribution', () => {
  it('a browser is the web, at once', () => {
    expect(appDistribution({}).value).toBe('web');
  });

  it.each(['direct', 'msstore', 'play'])('the installed app from %s says so once it has answered', async (distribution) => {
    const invoke = vi.fn<Invoke>().mockResolvedValue({ id: 'd1', platform: 'android', distribution });
    const copy = appDistribution(app(invoke));
    expect(copy.value).toBeUndefined();
    await settle();
    expect(invoke).toHaveBeenCalledWith('device_context');
    expect(copy.value).toBe(distribution);
  });

  it('an older app that does not say its distribution was installed by hand', async () => {
    const copy = appDistribution(app(vi.fn<Invoke>().mockResolvedValue({ id: 'd1' })));
    await settle();
    expect(copy.value).toBe('direct');
  });

  it('when the app cannot say, it stays unknown and the next screen asks again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const invoke = vi.fn<Invoke>().mockRejectedValueOnce('ipc_down').mockResolvedValue({ distribution: 'play' });
    const first = appDistribution(app(invoke));
    await settle();
    expect(first.value).toBeUndefined();
    expect(console.error).toHaveBeenCalled();
    const second = appDistribution(app(invoke));
    await settle();
    expect(second.value).toBe('play');
  });

  it('asks the app once per page: every screen shares the answer', async () => {
    const invoke = vi.fn<Invoke>().mockResolvedValue({ distribution: 'direct' });
    appDistribution(app(invoke));
    const later = appDistribution(app(invoke));
    await settle();
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(later.value).toBe('direct');
  });
});
