// What opened a part of the page gets the focus back when that part closes, as a window gives it back to its button.
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';

import { useOpenerFocus } from './useOpenerFocus';

afterEach(() => document.body.replaceChildren());

function host() {
  const open = ref(false);
  let remember!: () => void;
  mount(
    defineComponent({
      setup() {
        ({ remember } = useOpenerFocus(() => open.value));
        return () => h('div');
      },
    }),
    { attachTo: document.body },
  );
  return { open, remember: () => remember() };
}

function button(name: string): HTMLButtonElement {
  const found = document.createElement('button');
  found.textContent = name;
  document.body.append(found);
  return found;
}

async function settle(): Promise<void> {
  await nextTick();
  await nextTick();
}

describe('useOpenerFocus', () => {
  it('gives the focus back to what opened it once it closes', async () => {
    const page = host();
    const opener = button('Open');
    opener.focus();
    page.remember();
    page.open.value = true;
    button('Inside').focus();
    await settle();
    page.open.value = false;
    await settle();
    expect(document.activeElement).toBe(opener);
  });

  it('leaves the focus where it is when what opened it is gone', async () => {
    const page = host();
    const opener = button('Open');
    opener.focus();
    page.remember();
    page.open.value = true;
    await settle();
    opener.remove();
    const other = button('Other');
    other.focus();
    page.open.value = false;
    await settle();
    expect(document.activeElement).toBe(other);
  });
});
