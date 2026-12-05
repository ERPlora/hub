import { describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';

import { stepBackWhenEmptied } from './emptied-page';

describe('stepBackWhenEmptied', () => {
  it('steps back to the last page that still has rows when the one on screen was emptied elsewhere', async () => {
    const data = ref<unknown>({ rows: [{ id: 'a' }], total: 120, offset: 100 });
    const goToPage = vi.fn();
    stepBackWhenEmptied(data, ref(50), goToPage);
    data.value = { rows: [], total: 90, offset: 100 };
    await nextTick();
    expect(goToPage).toHaveBeenCalledWith(1);
  });

  it('leaves a page with rows, an empty list and a page not yet answered where they are', async () => {
    const data = ref<unknown>(undefined);
    const goToPage = vi.fn();
    stepBackWhenEmptied(data, ref(50), goToPage);
    for (const page of [{ rows: [{ id: 'a' }], total: 1, offset: 0 }, { rows: [], total: 0, offset: 0 }, undefined]) {
      data.value = page;
      await nextTick();
    }
    expect(goToPage).not.toHaveBeenCalled();
  });
});
