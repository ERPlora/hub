// PageFrame: a page the server makes (an invoice's A4, the tables' QR cards), shown as it is: framed from its own route,
// isolated, as tall as its page and shrunk to the width of a narrow screen; it prints the page as the server sent it.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { flush, mountBase } from '../__tests__/mount-base';
import PageFrame from './PageFrame.vue';

const printFrame = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('../lib/print', () => ({ printFrame }));

const SRC = '/api/invoice/invoices/page?invoice_id=i1';
const PAGE = '<body><div class="sheet">FACT-2026-000001</div></body>';

type Observed = (entries: { contentRect: { width: number } }[]) => void;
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
  printFrame.mockClear();
});

async function frame(locale: 'en' | 'es' = 'en', src: string | null = SRC, more: Record<string, unknown> = {}) {
  vi.stubGlobal('ResizeObserver', StageObserver);
  const props = { src, title: 'Invoice FACT-2026-000001', testid: 'invoice-page', marker: '.sheet', ...more };
  const m = await mountBase(PageFrame, { props, locale });
  const iframe = () => m.wrapper.get('iframe');
  /** The frame finishes loading `body`, a page `height` pixels tall whose content (its `marker`) is `width` wide. */
  async function loads(body: string, height = 1500, width = 794): Promise<void> {
    const doc = new DOMParser().parseFromString(`<!doctype html><html><head></head>${body}</html>`, 'text/html');
    Object.defineProperty(doc.documentElement, 'scrollHeight', { value: height, configurable: true });
    const content = doc.querySelector('.sheet');
    if (content) content.getBoundingClientRect = () => ({ width, height }) as DOMRect;
    Object.defineProperty(iframe().element, 'contentDocument', { value: doc, configurable: true });
    await iframe().trigger('load');
    await flush();
  }
  const loading = () => m.wrapper.find('[data-testid="invoice-page-loading"]').exists();
  return { ...m, iframe, loads, loading };
}

describe('PageFrame', () => {
  it('frames the page by its route, named for assistive tech and running nothing, with a sheet’s shape until it arrives', async () => {
    const { iframe, loading } = await frame();

    expect(iframe().attributes()).toMatchObject({ src: SRC, title: 'Invoice FACT-2026-000001', sandbox: 'allow-same-origin allow-modals' });
    expect(loading()).toBe(true);
  });

  it('waits with a sheet’s shape while there is no page to frame yet, and frames it once there is', async () => {
    const { wrapper, loading } = await frame('en', null);

    expect(loading()).toBe(true);
    expect(wrapper.find('iframe').exists()).toBe(false);
    await wrapper.setProps({ src: SRC });
    expect(wrapper.get('iframe').attributes('src')).toBe(SRC);
    expect(loading()).toBe(true);
  });

  it('frames the page again when its route changes, measured afresh', async () => {
    const { wrapper, loads, loading } = await frame();
    await loads(PAGE, 1500);

    await wrapper.setProps({ src: `${SRC}&duplicate=true` });

    expect(wrapper.get('iframe').attributes('src')).toBe(`${SRC}&duplicate=true`);
    expect(loading()).toBe(true);
    expect(wrapper.get('iframe').attributes('style')).toContain('height: 0px');
  });

  it('once the page arrives, is as tall as the page: the screen scrolls it, never the frame', async () => {
    const { wrapper, iframe, loads, loading } = await frame();

    await loads(PAGE, 1500);

    expect(loading()).toBe(false);
    expect(iframe().attributes('style')).toContain('height: 1500px');
    expect(wrapper.emitted('ready')).toHaveLength(1);
  });

  it('on a screen narrower than the sheet, shrinks it to the width and keeps all of it in sight', async () => {
    const { wrapper, iframe, loads } = await frame();
    await loads(PAGE, 1500);

    observed?.([{ contentRect: { width: (210 / 25.4) * 96 * 0.5 } }]);
    await flush();

    expect(iframe().attributes('style')).toContain('scale(0.5)');
    expect(wrapper.get('[data-testid="invoice-page"]').attributes('style')).toContain('height: 750px');
  });

  it('never grows the sheet past its own size on a wide screen', async () => {
    const { iframe, loads } = await frame();
    await loads(PAGE, 1500);

    observed?.([{ contentRect: { width: 2000 } }]);
    await flush();

    expect(iframe().attributes('style')).toContain('scale(1)');
  });

  it('fitted to what the page holds, takes its content\'s width, not an A4\'s, and shrinks from there', async () => {
    const { wrapper, iframe, loads } = await frame('en', SRC, { fit: true });
    await loads(PAGE, 300, 240);

    expect(iframe().attributes('style')).toContain('width: 240px');
    expect(wrapper.get('.page-frame').attributes('style')).toContain('--page-frame-width: 242px');
    observed?.([{ contentRect: { width: 120 } }]);
    await flush();
    expect(iframe().attributes('style')).toContain('scale(0.5)');
    expect(wrapper.get('[data-testid="invoice-page"]').attributes('style')).toContain('height: 150px');
  });

  it('without fitting, the frame is an A4\'s width whatever the page holds', async () => {
    const { wrapper, iframe, loads } = await frame();
    await loads(PAGE, 300, 240);

    expect(iframe().attributes('style')).not.toContain('width:');
    expect(wrapper.get('.page-frame').attributes('style') ?? '').not.toContain('width');
  });

  it('says the server’s words when what arrived is a refusal, not the page, and loads it again on «Retry»', async () => {
    const { wrapper, loads, loading } = await frame();

    await loads('<body><pre>{"error": {"code": "invoice.not_found", "message": "Invoice not found."}}</pre></body>');

    const failed = wrapper.get('[data-testid="invoice-page-error"]');
    expect(failed.text()).toContain('The document could not be loaded');
    expect(failed.text()).toContain('Invoice not found.');
    expect(wrapper.emitted('ready')).toBeUndefined();
    await wrapper.get('[data-testid="invoice-page-retry"]').trigger('click');
    expect(loading()).toBe(true);
    expect(wrapper.find('[data-testid="invoice-page-error"]').exists()).toBe(false);
  });

  it('a page without the element only the expected page carries is not taken for it', async () => {
    const { wrapper, loads } = await frame();

    await loads('<body><div class="other">FACT-2026-000001</div></body>');

    expect(wrapper.get('[data-testid="invoice-page-error"]').text()).toContain('The document could not be loaded');
    expect(wrapper.emitted('ready')).toBeUndefined();
  });

  it('a failure without words says only that it could not be loaded', async () => {
    const { wrapper, loads } = await frame();

    await loads('<body>Bad gateway</body>');

    expect(wrapper.get('[data-testid="invoice-page-error"]').text()).toContain('The document could not be loaded');
  });

  it('prints the page it holds, as the server sent it', async () => {
    const { wrapper, iframe, loads } = await frame();
    await loads(PAGE);

    await (wrapper.vm as unknown as { print(): Promise<void> }).print();

    expect(printFrame).toHaveBeenCalledExactlyOnceWith(iframe().element);
  });

  it('speaks Spanish', async () => {
    const { wrapper, loads } = await frame('es');

    await loads('<body>Bad gateway</body>');

    expect(wrapper.get('[data-testid="invoice-page-error"]').text()).toContain('No se pudo cargar el documento');
    expect(wrapper.get('[data-testid="invoice-page-retry"]').text()).toBe('Reintentar');
  });
});
