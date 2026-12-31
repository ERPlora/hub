// The notice of a product's, a service's or a set menu's form whose record saved and whose photo did not
// (INVENTORY-F30/F31, SERVICE-F34/F35, COMBO-F14): the form's own sentence with the server's reason (or «The photo could
// not be saved. Try again.» when it gave none) and «Retry», which the form answers by saving again. It answers «Save» at
// the foot of a long form, far from the top where it is painted, so it comes into view when it comes up.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, type PropType } from 'vue';

import { flush, mountBase } from '../__tests__/mount-base';
import ImageNotSaved from './ImageNotSaved.vue';

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

/** A form's notice: its own sentence in the slot, around the reason the notice hands it. */
const Form = defineComponent({
  props: { failure: { type: Object as PropType<{ reason: string } | null>, default: null }, disabled: Boolean },
  setup(props) {
    return () =>
      h(
        ImageNotSaved,
        { testid: 'f', failure: props.failure, disabled: props.disabled },
        { default: ({ reason }: { reason: string }) => h('span', { 'data-testid': 'sentence' }, `Saved, the photo not: ${reason}`) },
      );
  },
});

async function setup(props: Record<string, unknown>, locale: 'en' | 'es' = 'en') {
  const m = await mountBase(Form, { locale, props });
  const el = (id: string) => document.querySelector<HTMLElement & { disabled?: boolean }>(`[data-testid="${id}"]`);
  const retries = () => m.wrapper.findComponent(ImageNotSaved).emitted('retry') ?? [];
  return { ...m, el, retries };
}

describe('ImageNotSaved', () => {
  it('says nothing while no photo was refused', async () => {
    const s = await setup({ failure: null });
    expect(s.el('f-photo-failed')).toBeNull();
  });

  it('says the form’s sentence with the server’s reason, and «Retry» asks the form to save again', async () => {
    const s = await setup({ failure: { id: 'p1', reason: 'That file is not a photo.' } });
    expect(s.el('sentence')?.textContent).toBe('Saved, the photo not: That file is not a photo.');
    expect(s.el('f-photo-retry')?.textContent?.trim()).toBe('Retry');
    s.el('f-photo-retry')!.click();
    await flush();
    expect(s.retries()).toHaveLength(1);
  });

  it('a refusal without a reason says the photo could not be saved; in Spanish', async () => {
    const s = await setup({ failure: { id: 'p1', reason: '' } }, 'es');
    expect(s.el('sentence')?.textContent).toBe('Saved, the photo not: No se pudo guardar la foto. Inténtalo de nuevo.');
    expect(s.el('f-photo-retry')?.textContent?.trim()).toBe('Reintentar');
  });

  it('«Retry» waits while the form is saving', async () => {
    const s = await setup({ failure: { id: 'p1', reason: '' }, disabled: true });
    expect(s.el('f-photo-retry')?.disabled).toBe(true);
  });

  it('comes into view when the photo is refused, wherever the form was scrolled to', async () => {
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined);
    await setup({ failure: { id: 'p1', reason: '' } });
    expect(scrolled.mock.contexts.map((el) => (el as Element).getAttribute('data-testid'))).toContain('f-photo-failed');
  });
});
