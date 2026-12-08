// `useFileDrop`: files dragged from the computer are taken anywhere on the page, the page shows it while they are over
// it, and a drop on the app’s menu beside it is not left for the browser to open.
import { mount, type VueWrapper } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref, useTemplateRef } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useFileDrop } from './file-drop';

type DragType = 'dragenter' | 'dragover' | 'dragleave' | 'drop';

interface Fake {
  types: string[];
  files: File[];
  dropEffect: string;
}

const invoice = new File(['%PDF'], 'invoice.pdf', { type: 'application/pdf' });
const mounted: VueWrapper[] = [];

/** A drag event as Chrome sends it, fired at `target` and bubbling up to the window. */
function fire(target: Element, type: DragType, transfer: Partial<Fake> = {}): { event: Event; transfer: Fake } {
  const data: Fake = { types: ['Files'], files: [invoice], dropEffect: 'none', ...transfer };
  const event = new Event(type, { bubbles: true, cancelable: true, composed: true });
  Object.defineProperty(event, 'dataTransfer', { value: data });
  target.dispatchEvent(event);
  return { event, transfer: data };
}

/** The app's menu, then a page with its header and its content holding the component that takes the drop. */
function page(options: { enabled?: boolean; hidden?: boolean } = {}) {
  const onFiles = vi.fn();
  const enabled = ref(options.enabled ?? true);
  const Probe = defineComponent({
    setup() {
      const drop = useFileDrop(useTemplateRef<HTMLElement>('anchor'), { enabled, onFiles });
      return () => h('section', { ref: 'anchor', 'data-dropping': String(drop.dropping.value), 'data-zone': drop.zone.value?.className ?? '' }, [
        h('p', { class: 'row' }, 'row'),
        h('p', { class: 'other-row' }, 'other row'),
      ]);
    },
  });
  const menu = document.createElement('ion-menu');
  const root = document.createElement('div');
  root.className = options.hidden ? 'ion-page ion-page-hidden' : 'ion-page';
  const header = document.createElement('ion-header');
  const content = document.createElement('ion-content');
  const anchor = document.createElement('div');
  content.append(anchor);
  root.append(header, content);
  document.body.append(menu, root);
  const wrapper = mount(Probe, { attachTo: anchor });
  mounted.push(wrapper);
  const section = () => wrapper.find('section');
  return {
    wrapper, onFiles, enabled, menu, header, content,
    row: () => wrapper.find('.row').element,
    otherRow: () => wrapper.find('.other-row').element,
    dropping: () => section().attributes('data-dropping') === 'true',
    zone: () => section().attributes('data-zone'),
  };
}

afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount());
  document.body.innerHTML = '';
});

describe('useFileDrop', () => {
  it('takes the whole page as its zone', async () => {
    const p = page();
    await nextTick();
    expect(p.zone()).toBe('ion-page');
  });

  it('shows that files dragged over the page are taken, and lets them be copied there', async () => {
    const p = page();
    expect(fire(p.row(), 'dragenter').event.defaultPrevented).toBe(true);
    const { event, transfer } = fire(p.row(), 'dragover');
    await nextTick();
    expect(event.defaultPrevented).toBe(true);
    expect(transfer.dropEffect).toBe('copy');
    expect(p.dropping()).toBe(true);
  });

  it('hands over every file dropped anywhere on the page, below the list and on its header too, and stops showing it', async () => {
    const p = page();
    const second = new File(['%PDF'], 'receipt.pdf', { type: 'application/pdf' });
    fire(p.content, 'dragenter');
    const { event } = fire(p.content, 'drop', { files: [invoice, second] });
    await nextTick();
    expect(event.defaultPrevented).toBe(true);
    expect(p.onFiles).toHaveBeenCalledWith([invoice, second]);
    expect(p.dropping()).toBe(false);
    fire(p.header, 'drop');
    expect(p.onFiles).toHaveBeenLastCalledWith([invoice]);
  });

  it('keeps showing it while the files move from one row to another', async () => {
    const p = page();
    fire(p.row(), 'dragenter');
    fire(p.otherRow(), 'dragenter');
    fire(p.row(), 'dragleave');
    await nextTick();
    expect(p.dropping()).toBe(true);
  });

  it('stops showing it when the files leave the window or the drag is let go', async () => {
    const p = page();
    fire(p.row(), 'dragenter');
    fire(p.row(), 'dragleave');
    await nextTick();
    expect(p.dropping()).toBe(false);
  });

  it('does not take files over the app’s menu, yet keeps the browser from opening them there', async () => {
    const p = page();
    fire(p.menu, 'dragenter');
    const { event, transfer } = fire(p.menu, 'dragover');
    const dropped = fire(p.menu, 'drop').event;
    await nextTick();
    expect(p.dropping()).toBe(false);
    expect(event.defaultPrevented).toBe(true);
    expect(transfer.dropEffect).toBe('none');
    expect(dropped.defaultPrevented).toBe(true);
    expect(p.onFiles).not.toHaveBeenCalled();
  });

  it('stops showing it when the files move from the page to the app’s menu', async () => {
    const p = page();
    fire(p.row(), 'dragenter');
    fire(p.menu, 'dragenter');
    fire(p.row(), 'dragleave');
    await nextTick();
    expect(p.dropping()).toBe(false);
  });

  it('leaves alone a drag that carries no files, like a row moved inside the page', () => {
    const p = page();
    const over = fire(p.row(), 'dragover', { types: ['text/plain'] }).event;
    const dropped = fire(p.row(), 'drop', { types: ['text/plain'], files: [] }).event;
    expect(over.defaultPrevented).toBe(false);
    expect(dropped.defaultPrevented).toBe(false);
    expect(p.onFiles).not.toHaveBeenCalled();
  });

  it('does nothing for a person who may not upload', async () => {
    const p = page({ enabled: false });
    fire(p.row(), 'dragenter');
    const dropped = fire(p.row(), 'drop').event;
    await nextTick();
    expect(dropped.defaultPrevented).toBe(false);
    expect(p.dropping()).toBe(false);
    expect(p.onFiles).not.toHaveBeenCalled();
  });

  it('does nothing while its page is hidden behind the one on screen', () => {
    const p = page({ hidden: true });
    const dropped = fire(p.menu, 'drop').event;
    expect(dropped.defaultPrevented).toBe(false);
    expect(p.onFiles).not.toHaveBeenCalled();
  });

  it('stops listening once the page is gone', () => {
    const p = page();
    const { menu } = p;
    p.wrapper.unmount();
    mounted.splice(0);
    const dropped = fire(menu, 'drop').event;
    expect(dropped.defaultPrevented).toBe(false);
    expect(p.onFiles).not.toHaveBeenCalled();
  });
});
