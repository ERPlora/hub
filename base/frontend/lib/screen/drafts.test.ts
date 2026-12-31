// A text the assistant left in a box of the screen, which it then sends itself with a write, leaves the box empty, as
// the screen's own Send does; a box with other words is left as it is.
import { IonTextarea } from '@ionic/vue';
import { describe, expect, it } from 'vitest';
import { h, ref } from 'vue';

import { mountScreen } from './__tests__/screen';
import { Drafts } from './drafts';
import { type Field, fieldsIn } from './fields';
import { fillField } from './fill';

/** A box bound to a model, as a Chat conversation has it. */
async function aBox() {
  const model = ref('');
  const { page } = await mountScreen(() =>
    h(IonTextarea, { label: 'Write a message', modelValue: model.value, 'onUpdate:modelValue': (value: string) => (model.value = value) }),
  );
  return { model, box: fieldsIn(page)[0] as Field };
}

describe('Drafts', () => {
  it('empties the box whose text a write sends, and the page model hears it', async () => {
    const { model, box } = await aBox();
    const drafts = new Drafts();
    await fillField(box, 'The car park is across the square.');
    drafts.wrote(box, 'The car park is across the square.');
    drafts.sent({ conversation_id: 'c1', text: ' The car park is  across the square. ' });
    expect(model.value).toBe('');
  });

  it('finds the text anywhere in what the write sends', async () => {
    const { model, box } = await aBox();
    const drafts = new Drafts();
    await fillField(box, 'Hello');
    drafts.wrote(box, 'Hello');
    drafts.sent({ message: { parts: [{ body: 'Hello' }] } });
    expect(model.value).toBe('');
  });

  it('leaves the box when the write sends other words', async () => {
    const { model, box } = await aBox();
    const drafts = new Drafts();
    await fillField(box, 'Hello');
    drafts.wrote(box, 'Hello');
    drafts.sent({ text: 'Goodbye' });
    expect(model.value).toBe('Hello');
  });

  it('leaves the box when the person changed its words after the assistant wrote them', async () => {
    const { model, box } = await aBox();
    const drafts = new Drafts();
    await fillField(box, 'Hello');
    drafts.wrote(box, 'Hello');
    await fillField(box, 'Hello, see you tonight');
    drafts.sent({ text: 'Hello' });
    expect(model.value).toBe('Hello, see you tonight');
  });

  it('empties a box only once: a second write of the same text leaves what the person wrote since', async () => {
    const { model, box } = await aBox();
    const drafts = new Drafts();
    await fillField(box, 'Hello');
    drafts.wrote(box, 'Hello');
    drafts.sent({ text: 'Hello' });
    await fillField(box, 'Hello');
    drafts.sent({ text: 'Hello' });
    expect(model.value).toBe('Hello');
  });
});
