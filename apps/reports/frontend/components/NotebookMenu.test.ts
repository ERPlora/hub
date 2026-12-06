import { describe, expect, it } from 'vitest';

import { flush, mountReports } from '../__tests__/mount-reports';
import NotebookMenu from './NotebookMenu.vue';

const Popover = { name: 'IonPopover', props: ['isOpen'], template: '<div v-if="isOpen"><slot /></div>' };
const stubs = { IonPopover: Popover, IonLabel: { template: '<span><slot /></span>' } };

describe('NotebookMenu', () => {
  it('offers recalculation and the two report exports with icons and text, never how a block is calculated', async () => {
    const m = await mountReports(NotebookMenu, { props: { open: true, pending: null }, stubs });
    await m.find('notebook-recalculate').trigger('click');
    expect(m.wrapper.emitted('recalculate')).toEqual([[]]);
    expect(m.wrapper.find('[data-testid="notebook-export-notebook"]').exists()).toBe(false);
    for (const kind of ['pdf', 'excel']) {
      const item = m.find(`notebook-export-${kind}`);
      expect(item.find('ion-icon').exists()).toBe(true);
      expect(item.text()).not.toBe('');
      await item.trigger('click');
      expect(m.wrapper.emitted('download')?.at(-1)).toEqual([kind]);
    }
    expect(m.wrapper.emitted('update:open')?.length).toBe(3);
  });

  it('stays open when opened again while its last closing is still finishing', async () => {
    const m = await mountReports(NotebookMenu, { props: { open: true, pending: null }, stubs });
    await m.find('notebook-export-pdf').trigger('click');
    expect(m.wrapper.emitted('update:open')).toEqual([[false]]);
    await m.wrapper.setProps({ open: false });
    await m.wrapper.setProps({ open: true });
    m.wrapper.findComponent(Popover).vm.$emit('didDismiss');
    await flush();
    expect(m.wrapper.emitted('update:open')).toEqual([[false]]);
    m.wrapper.findComponent(Popover).vm.$emit('willDismiss');
    expect(m.wrapper.emitted('update:open')).toEqual([[false], [false]]);
  });
});
