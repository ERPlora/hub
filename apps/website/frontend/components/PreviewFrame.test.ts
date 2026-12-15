// PreviewFrame: the draft as visitors will see it (`website.site.preview`, the same render as the public page) in
// a frame, reloaded after each save, at a computer's width shrunk to its box or at a phone's; a load that is not the
// page says so.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ionValue, mountWebsite, settle } from '../__tests__/mount-website';
import PreviewFrame from './PreviewFrame.vue';

type Observed = (entries: { contentRect: { width: number; height: number } }[]) => void;
let observed: Observed | null = null;

class StageObserver {
  constructor(callback: Observed) {
    observed = callback;
  }
  observe(): void {}
  disconnect(): void {}
}

afterEach(() => {
  vi.unstubAllGlobals();
  observed = null;
});

/** The preview's box is measured `width` by `height` pixels. */
async function boxOf(width: number, height: number): Promise<void> {
  observed?.([{ contentRect: { width, height } }]);
  await settle();
}

async function frame(props: Record<string, unknown> = {}) {
  vi.stubGlobal('ResizeObserver', StageObserver);
  const mounted = await mountWebsite(PreviewFrame, { props: { reloadKey: 1, ...props } });
  const iframe = () => mounted.wrapper.get('iframe');
  /** The frame finishes loading `body` (a page whose body says its template, or anything else). */
  async function loads(body: string): Promise<void> {
    const doc = new DOMParser().parseFromString(`<!doctype html><html><head></head>${body}</html>`, 'text/html');
    Object.defineProperty(iframe().element, 'contentDocument', { value: doc, configurable: true });
    await iframe().trigger('load');
    await settle();
  }
  return { ...mounted, iframe, loads };
}

describe('PreviewFrame', () => {
  it('frames the preview route, named for assistive tech, loading until the page arrives', async () => {
    const { wrapper, iframe, loads } = await frame();
    expect(iframe().attributes('src')).toBe('/api/website/site/preview?v=1');
    expect(iframe().attributes('title')).toBe('Preview of your website');
    expect(wrapper.find('[data-testid="website-preview-loading"]').exists()).toBe(true);
    await loads('<body class="ws ws-classic" data-ep-template="classic"></body>');
    expect(wrapper.find('[data-testid="website-preview-loading"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="website-preview-error"]').exists()).toBe(false);
  });

  it('reloads after each save', async () => {
    const { wrapper, iframe } = await frame();
    await wrapper.setProps({ reloadKey: 2 });
    expect(iframe().attributes('src')).toBe('/api/website/site/preview?v=2');
    expect(wrapper.find('[data-testid="website-preview-loading"]').exists()).toBe(true);
  });

  it('says so when what loaded is not the page (an error answer)', async () => {
    const { wrapper, loads } = await frame();
    await loads('<body><pre>{"error": {"code": "permission_denied"}}</pre></body>');
    expect(wrapper.get('[data-testid="website-preview-error"]').attributes('role')).toBe('alert');
  });

  it('switches between a computer and a phone width', async () => {
    const { wrapper } = await frame();
    expect(wrapper.get('.wp-stage').classes()).toContain('wp-stage--desktop');
    await ionValue(wrapper.get('[data-testid="website-preview-width"]').element, 'mobile', 'ionChange');
    expect(wrapper.get('.wp-stage').classes()).toContain('wp-stage--mobile');
  });

  it('on «Computer», draws the page in a window as wide as a computer’s, shrunk to fill its box', async () => {
    const { iframe } = await frame();
    await boxOf(640, 500);
    const style = iframe().attributes('style');
    expect(style).toContain('width: 1280px');
    expect(style).toContain('height: 1000px');
    expect(style).toContain('scale(0.5)');
  });

  it('on «Computer», in a box wider than a computer, draws the page at the box’s width, unshrunk', async () => {
    const { iframe } = await frame();
    await boxOf(1500, 800);
    const style = iframe().attributes('style');
    expect(style).toContain('width: 1500px');
    expect(style).toContain('height: 800px');
    expect(style).toContain('scale(1)');
  });

  it('on «Phone», draws the page at a phone’s width, unshrunk', async () => {
    const { wrapper, iframe } = await frame();
    await boxOf(640, 500);
    await ionValue(wrapper.get('[data-testid="website-preview-width"]').element, 'mobile', 'ionChange');
    expect(iframe().attributes('style') ?? '').not.toContain('scale');
    expect(iframe().attributes('style') ?? '').not.toContain('width');
  });

  it('reloads on demand', async () => {
    const { wrapper, iframe } = await frame();
    await wrapper.get('[data-testid="website-preview-reload"]').trigger('click');
    expect(iframe().attributes('src')).toMatch(/^\/api\/website\/site\/preview\?v=1\.\d+$/);
  });
});
