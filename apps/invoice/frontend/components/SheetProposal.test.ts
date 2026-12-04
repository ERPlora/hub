import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { click, mountInvoice } from '../__tests__/mount-invoice';
import SheetProposal from './SheetProposal.vue';

const Host = defineComponent(() => () => h(SheetProposal, { name: 'Paint', testid: 'sheet-proposal-1' }, () => h('p', { 'data-testid': 'proposed' }, 'Paint · 45 €')));

describe('SheetProposal', () => {
  it('marks what the assistant proposes and offers to accept or undo it by icon, named after it', async () => {
    const m = await mountInvoice(Host);
    expect(m.find('proposed').text()).toBe('Paint · 45 €');
    expect(m.find('sheet-proposal-1').text()).toContain('Proposed by the assistant');
    const accept = m.find('sheet-proposal-1-accept');
    const undo = m.find('sheet-proposal-1-undo');
    expect([accept.attributes('aria-label'), accept.attributes('title')]).toEqual(['Accept: Paint', 'Accept: Paint']);
    expect([undo.attributes('aria-label'), undo.attributes('title')]).toEqual(['Undo: Paint', 'Undo: Paint']);
    expect([accept.text(), undo.text()]).toEqual(['', '']);
    expect(accept.find('[slot="icon-only"]').exists()).toBe(true);
    await click(accept.element);
    await click(undo.element);
    const emitted = m.wrapper.findComponent(SheetProposal).emitted();
    expect([emitted.accept, emitted.undo]).toEqual([[[]], [[]]]);
  });

  it('says it in Spanish', async () => {
    const m = await mountInvoice(Host, { locale: 'es' });
    expect(m.find('sheet-proposal-1').text()).toContain('Propuesta del asistente');
    expect(m.find('sheet-proposal-1-accept').attributes('aria-label')).toBe('Aceptar: Paint');
    expect(m.find('sheet-proposal-1-undo').attributes('aria-label')).toBe('Deshacer: Paint');
  });
});
