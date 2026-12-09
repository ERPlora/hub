// The colour of a group or a tag (CUSTOMER-F27, F28): the theme's colours by their names, and a colour stored before
// that is not one of them as one more option; the server's reason under it, and the `name` a window hears it by.
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { flush, mountCustomer } from '../__tests__/mount-customer';
import ColorSelect from './ColorSelect.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

async function setup(stored: string, errorText?: string, locale: 'en' | 'es' = 'en') {
  const color = ref(stored || 'primary');
  const Host = defineComponent({
    setup: () => () =>
      h(ColorSelect, {
        modelValue: color.value,
        'onUpdate:modelValue': (value: string) => (color.value = value),
        testid: 'x-color',
        label: 'Color',
        stored,
        name: 'color',
        errorText,
      }),
  });
  const m = await mountCustomer(Host, { attachTo: document.body, locale });
  await flush();
  const select = document.querySelector('[data-testid="x-color"]') as HTMLElement & { value?: unknown; errorText?: string; name?: string };
  const offered = () =>
    [...select.querySelectorAll<HTMLElement & { value?: unknown }>('ion-select-option')].map((option) => [option.value, option.textContent?.trim()]);
  return { ...m, color, select, offered };
}

describe('ColorSelect', () => {
  it('offers the theme’s colours by their names, the chosen one selected, under the name its window hears it by', async () => {
    const s = await setup('warning');
    expect(s.offered()).toEqual([
      ['primary', 'Blue'],
      ['secondary', 'Light blue'],
      ['tertiary', 'Purple'],
      ['success', 'Green'],
      ['warning', 'Yellow'],
      ['danger', 'Red'],
      ['medium', 'Grey'],
      ['dark', 'Black'],
    ]);
    expect([s.select.value, s.select.name]).toEqual(['warning', 'color']);
  });

  it('keeps a colour stored before the theme’s as one more option, by what it is', async () => {
    const s = await setup('#ff0000');
    expect(s.offered().at(-1)).toEqual(['#ff0000', '#ff0000']);
  });

  it('a choice goes up as the new colour', async () => {
    const s = await setup('primary');
    s.select.value = 'danger';
    s.select.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'danger' } }));
    await flush();
    expect(s.color.value).toBe('danger');
  });

  it('paints the server’s reason under it, marked', async () => {
    const s = await setup('primary', 'Choose a colour of the list.');
    expect(s.select.errorText).toBe('Choose a colour of the list.');
    expect(['ion-invalid', 'ion-touched'].map((mark) => s.select.classList.contains(mark))).toEqual([true, true]);
  });

  it('speaks Spanish', async () => {
    const s = await setup('success', undefined, 'es');
    expect(s.offered().find(([value]) => value === 'success')?.[1]).toBe('Verde');
  });
});
