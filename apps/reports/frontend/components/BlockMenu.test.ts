import { describe, expect, it } from 'vitest';

import { mountReports } from '../__tests__/mount-reports';
import { block } from '../__tests__/fixtures';
import BlockMenu from './BlockMenu.vue';

describe('BlockMenu', () => {
  it('opens the block actions and emits the chosen one', async () => {
    const m = await mountReports(BlockMenu, {
      props: { block: block(), first: false, last: false },
      stubs: {
        IonPopover: { props: ['isOpen'], template: '<div v-if="isOpen"><slot /></div>' },
        IonLabel: { template: '<span><slot /></span>' },
      },
    });
    await m.wrapper.get('[data-testid="block-b1-menu"]').trigger('click');
    await m.wrapper.get('[data-testid="block-b1-edit"]').trigger('click');
    expect(m.wrapper.emitted('edit')).toEqual([[]]);
    await m.wrapper.get('[data-testid="block-b1-menu"]').trigger('click');
    await m.wrapper.get('[data-testid="block-b1-delete"]').trigger('click');
    expect(m.wrapper.emitted('delete')).toEqual([[block()]]);
  });
});
