import { afterEach, describe, expect, it } from 'vitest';

import { click, ionValue, mountBase, settle } from '../__tests__/mount-base';
import NameModal from './NameModal.vue';

async function open(props: Record<string, unknown> = {}) {
  const m = await mountBase(NameModal, {
    locale: 'es',
    props: { testid: 'folder', title: 'Nueva carpeta', submitLabel: 'Crear', label: 'Nombre', maxlength: 80, name: '', open: false, canDismiss: () => true, ...props },
  });
  await m.wrapper.setProps({ open: true });
  await settle();
  const field = () => m.inDoc('folder-name') as HTMLElement & { value: string; errorText?: string };
  const submit = async () => {
    await click(m.inDoc('folder-submit'));
    await settle();
  };
  return { ...m, field, submit };
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('NameModal', () => {
  it('without a name, its button is on and says under the field what is missing, and nothing is sent', async () => {
    const m = await open();
    expect((m.inDoc('folder-submit') as HTMLElement & { disabled?: boolean }).disabled).toBeFalsy();
    await m.submit();
    expect(m.wrapper.emitted('submit')).toBeUndefined();
    expect(m.field().errorText).toBe('Rellena este campo.');
    expect(m.field().classList.contains('ion-invalid') && m.field().classList.contains('ion-touched')).toBe(true);
  });

  it('hands back what is typed, and sends once there is a name', async () => {
    const m = await open();
    await ionValue(m.field(), 'Facturas', 'ionInput');
    expect(m.wrapper.emitted('update:name')?.at(-1)).toEqual(['Facturas']);
    await m.wrapper.setProps({ name: 'Facturas' });
    await m.submit();
    expect(m.wrapper.emitted('submit')).toHaveLength(1);
  });

  it('opens with the name it had, and says under it what the server refuses', async () => {
    const m = await open({ name: 'marzo.pdf' });
    expect(m.field().value).toBe('marzo.pdf');
    await m.wrapper.setProps({ error: { message: 'Ya hay uno con ese nombre.', fields: { name: 'Ya hay uno con ese nombre.' } } });
    await settle();
    expect(m.field().errorText).toBe('Ya hay uno con ese nombre.');
  });
});
