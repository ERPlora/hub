// One document of the representation authorisation (VERIFACTU-F05): «Attach…» opens its own picker, which takes one PDF;
// the file picked is named, with its way out; and what is missing is said under the button, not by a button gone grey.
import { FilePicker } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { click, mountVerifactu } from '../__tests__/mount-verifactu';
import GrantDocument from './GrantDocument.vue';

const PDF = new File(['%PDF'], 'dni.pdf', { type: 'application/pdf' });

async function setup(props: { file?: File | null; missing?: string; disabled?: boolean } = {}) {
  const m = await mountVerifactu(GrantDocument, { path: '/verifactu/config', props: { name: 'id_copy', file: null, ...props } });
  return { ...m, slot: m.wrapper.findComponent(GrantDocument) };
}

describe('a document of the authorisation', () => {
  it('hands over the file picked, one PDF', async () => {
    const s = await setup();
    const picker = s.wrapper.getComponent(FilePicker);
    expect([picker.props('title'), picker.props('accept'), picker.props('multiple')]).toEqual(['Attach a copy of the ID (PDF)', '.pdf,application/pdf', false]);
    picker.vm.$emit('files', [PDF]);
    expect(s.slot.emitted('pick')).toEqual([[PDF]]);
  });

  it('names the file picked and takes it out', async () => {
    const s = await setup({ file: PDF });
    expect(s.find('verifactu-grant-picked-id_copy').text()).toContain('dni.pdf');
    await click(s.find('verifactu-grant-remove-id_copy').element);
    expect(s.slot.emitted('remove')).toHaveLength(1);
  });

  it('says what is missing under its button, where the form looks for it to bring it into view', async () => {
    const s = await setup({ missing: 'Attach a copy of the identity document.' });
    const said = s.find('verifactu-grant-missing-id_copy');
    expect(said.text()).toBe('Attach a copy of the identity document.');
    expect([said.attributes('data-missing'), said.attributes('role')]).toEqual(['', 'alert']);
  });

  it('says nothing while nothing is missing', async () => {
    const s = await setup();
    expect(s.find('verifactu-grant-missing-id_copy').exists()).toBe(false);
  });
});
