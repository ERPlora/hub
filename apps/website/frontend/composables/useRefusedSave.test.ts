// useRefusedSave: a press of «Save» or «Publish» that was refused brings what is wrong into view, wherever its section
// is; a save nobody pressed never moves the page.
import type { FormModalError } from '@erplora/ui/components';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref, shallowRef } from 'vue';

import { useRefusedSave } from './useRefusedSave';

const REFUSED: FormModalError = { message: 'Not valid.', fields: { 'content.location.map_url': 'Enter a link.' } };
const scrolled: string[] = [];

afterEach(() => {
  scrolled.length = 0;
  vi.restoreAllMocks();
});

function setup(open: string[] = ['hero']) {
  vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
    scrolled.push(this.id);
  });
  const error = shallowRef<FormModalError | null>(null);
  const openSections = ref(open);
  const view = ref<'edit' | 'preview'>('preview');
  let refused!: ReturnType<typeof useRefusedSave>;
  mount(
    defineComponent(() => {
      const editor = ref<HTMLElement | null>(null);
      refused = useRefusedSave(editor, error, { openSections, showForm: () => (view.value = 'edit') });
      return () =>
        h('div', { ref: editor }, [
          h('ion-accordion', { 'data-testid': 'website-section-location', class: openSections.value.includes('location') ? 'accordion-expanded' : '' }, [
            h('p', { id: 'map', class: refused.fields.value['content.location.map_url'] ? 'ion-invalid' : '' }),
          ]),
        ]);
    }),
    { attachTo: document.body },
  );
  return { error, openSections, view, refused };
}

describe('useRefusedSave', () => {
  it('leaves the page still when the draft was saved by itself', async () => {
    const { error, openSections, view, refused } = setup();
    error.value = REFUSED;
    await nextTick();
    await nextTick();
    expect([refused.fields.value, refused.showsError.value]).toEqual([REFUSED.fields, true]);
    expect([scrolled, openSections.value, view.value]).toEqual([[], ['hero'], 'preview']);
  });

  it('shows the form, unfolds the section and brings the field into view after a press', async () => {
    const { error, openSections, view, refused } = setup();
    error.value = REFUSED;
    await refused.showWhy();
    expect([scrolled, openSections.value, view.value]).toEqual([['map'], ['hero', 'location'], 'edit']);
  });

  it('unfolds nothing for a refusal that names no section', async () => {
    const { error, openSections, refused } = setup();
    error.value = { message: 'Not now.' };
    await refused.showWhy();
    expect(openSections.value).toEqual(['hero']);
  });
});
