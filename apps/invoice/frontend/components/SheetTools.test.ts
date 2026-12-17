import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { click, flush, mountInvoice } from '../__tests__/mount-invoice';
import { overlayStub } from '../__tests__/sheet';
import SheetTools from './SheetTools.vue';


async function setup(props: Record<string, unknown> = {}) {
  const acts: string[] = [];
  const keys: string[] = [];
  const Host = defineComponent(() => () =>
    h(SheetTools, { name: 'Not included', testid: 'block-3', onAct: (id: string) => acts.push(id), onKeydown: (event: KeyboardEvent) => keys.push(event.key), ...props }),
  );
  const m = await mountInvoice(Host, { stubs: { IonPopover: overlayStub('IonPopover') } });
  return { ...m, acts, keys };
}

describe('SheetTools', () => {
  it('names its handle and its «⋮» after what they move, with no words of their own', async () => {
    const s = await setup();
    const handle = s.find('block-3-handle');
    expect(handle.attributes('aria-label')).toBe('Move Not included');
    expect(handle.attributes('title')).toBe('Move Not included');
    expect(handle.attributes('tabindex')).toBe('0');
    const more = s.find('block-3-more');
    expect(more.attributes('aria-label')).toBe('More options for Not included');
    expect(more.text()).toBe('');
  });

  it('offers to move it up and down, duplicate it and remove it, and says what was picked', async () => {
    const s = await setup();
    await click(s.find('block-3-more').element);
    await flush();
    expect(['up', 'down', 'duplicate', 'remove'].map((id) => s.find(`block-3-menu-${id}`).exists())).toEqual([true, true, true, true]);
    await click(s.find('block-3-menu-down').element);
    await flush();
    expect(s.acts).toEqual(['down']);
  });

  it('offers no way up from the top nor down from the bottom', async () => {
    const s = await setup({ first: true, last: true });
    await click(s.find('block-3-more').element);
    await flush();
    expect(s.find('block-3-menu-up').exists()).toBe(false);
    expect(s.find('block-3-menu-down').exists()).toBe(false);
  });

  it('offers only to remove what stays where it is, with no handle', async () => {
    const s = await setup({ fixed: true });
    expect(s.find('block-3-handle').exists()).toBe(false);
    await click(s.find('block-3-more').element);
    await flush();
    expect(['up', 'down', 'duplicate', 'remove'].map((id) => s.find(`block-3-menu-${id}`).exists())).toEqual([false, false, false, true]);
  });

  it('takes the focus back on its handle once a lifted one has moved', async () => {
    const place = ref(2);
    const Host = defineComponent(() => () => h(SheetTools, { name: 'Note', testid: 'row-4', lifted: true, held: true, place: place.value }));
    const m = await mountInvoice(Host, { stubs: { IonPopover: overlayStub('IonPopover') }, attachTo: document.body } as never);
    (document.activeElement as HTMLElement | null)?.blur();
    place.value = 1;
    await flush();
    expect(document.activeElement?.getAttribute('data-testid')).toBe('row-4-handle');
    m.wrapper.unmount();
  });

  it('takes the focus when it is painted while held, as a block lands on the other side of the table', async () => {
    const m = await mountInvoice(defineComponent(() => () => h(SheetTools, { name: 'Payment', testid: 'block-3', lifted: true, held: true })), { stubs: { IonPopover: overlayStub('IonPopover') }, attachTo: document.body } as never);
    await flush();
    expect(document.activeElement?.getAttribute('data-testid')).toBe('block-3-handle');
    m.wrapper.unmount();
  });

  it('takes the focus back once Escape has put it back, no longer lifted', async () => {
    const place = ref(2);
    const Host = defineComponent(() => () => h(SheetTools, { name: 'Note', testid: 'row-4', lifted: false, held: true, place: place.value }));
    const m = await mountInvoice(Host, { stubs: { IonPopover: overlayStub('IonPopover') }, attachTo: document.body } as never);
    (document.activeElement as HTMLElement | null)?.blur();
    place.value = 1;
    await flush();
    expect(document.activeElement?.getAttribute('data-testid')).toBe('row-4-handle');
    m.wrapper.unmount();
  });

  it('leaves the focus alone when it is not held', async () => {
    const place = ref(2);
    const Host = defineComponent(() => () => h(SheetTools, { name: 'Note', testid: 'row-4', place: place.value }));
    const m = await mountInvoice(Host, { stubs: { IonPopover: overlayStub('IonPopover') }, attachTo: document.body } as never);
    place.value = 1;
    await flush();
    expect(document.activeElement).toBe(document.body);
    m.wrapper.unmount();
  });

  it('hands the handle’s keys on, and says whether it is lifted', async () => {
    const s = await setup({ lifted: true });
    expect(s.find('block-3-handle').attributes('aria-pressed')).toBe('true');
    await s.find('block-3-handle').trigger('keydown', { key: 'ArrowDown' });
    expect(s.keys).toEqual(['ArrowDown']);
  });
});
