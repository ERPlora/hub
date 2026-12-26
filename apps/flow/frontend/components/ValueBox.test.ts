// One value composed of text the owner types and data they pick (WORKBOOK FLOW-F11): a picked datum is
// a pill with its words (never a path on screen), each piece of text its own box; «Insert data» asks
// the editor's one picker and adds what it answers.
import { Combo } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import { computed, shallowRef } from 'vue';

import { click, ionValue, mountFlow, settle, TASK_CATALOG, TASK_STEPS } from '../__tests__/mount-flow';
import { EVENT_SAMPLE, type SampleState } from '../composables/useEventSample';
import { TRIGGER_EVENT } from '../composables/useTriggerEvent';
import ValueBox from './ValueBox.vue';

async function setup(modelValue: unknown, pick: () => Promise<string | null> = async () => 'input.customer_name') {
  const m = await mountFlow(ValueBox, { props: { modelValue, label: 'Title', testid: 'vb', steps: TASK_STEPS, catalog: TASK_CATALOG, pick } });
  const emitted = () => (m.wrapper.emitted('update:modelValue') ?? []).map(([value]) => value);
  const texts = () => m.wrapper.findAll('[data-testid^="vb-text-"]').map((input) => (input.element as HTMLInputElement).value);
  const pills = () => m.wrapper.findAll('[data-testid^="vb-pill-"]').map((pill) => pill.text());
  return { ...m, emitted, texts, pills };
}

describe('ValueBox', () => {
  it('paints text and pills with their words, never the path', async () => {
    const s = await setup('Call {{input.customer_name}} about {{steps.s1.number}}');
    expect(s.find('vb-label').text()).toBe('Title');
    expect(s.pills()).toEqual(['Customer name', '1. Create a task › Number']);
    expect(s.texts()).toEqual(['Call ', ' about ', '']);
    expect(s.wrapper.text()).not.toContain('{{');
  });

  it('typing changes the value; a number is sent as one', async () => {
    const s = await setup('');
    const input = s.find('vb-text-0');
    (input.element as HTMLInputElement).value = '10000';
    await input.trigger('input');
    expect(s.emitted()).toEqual([10000]);
  });

  describe('what an action asks for as a number, with the Hub in Spanish (hub#4309)', () => {
    async function figure(modelValue: unknown, asked = true) {
      const m = await mountFlow(ValueBox, { locale: 'es', props: { modelValue, figure: asked, label: 'Cantidad', testid: 'vb', steps: TASK_STEPS, catalog: TASK_CATALOG, pick: async () => null } });
      const box = () => m.find('vb-text-0').element as HTMLTextAreaElement;
      const type = async (text: string) => {
        box().value = text;
        await m.find('vb-text-0').trigger('input');
        const value = m.wrapper.emitted('update:modelValue')?.at(-1)?.[0];
        await m.wrapper.setProps({ modelValue: value as never });
        return value;
      };
      return { box, type };
    }

    it('is read with its comma, and what is being typed is not rewritten', async () => {
      const s = await figure('');
      for (const [text, value] of [['2,', '2,'], ['2,0', 2], ['2,05', 2.05], ['2.5', 2.5]] as const) {
        expect(await s.type(text)).toBe(value);
        expect(s.box().value).toBe(text);
      }
    });

    it.each([2.5, '2.5', '2,5'])('one saved as %j opens with its comma', async (saved) => {
      expect((await figure(saved)).box().value).toBe('2,5');
    });

    it('a text is left as it is where no number is asked for', async () => {
      expect((await figure('2.5', false)).box().value).toBe('2.5');
    });

    it('one kept as typed because it reads two ways opens as it was written, never as one of its readings (hub#4284)', async () => {
      expect((await figure('1.000')).box().value).toBe('1.000');
      expect((await figure('136.791')).box().value).toBe('136.791');
    });

    it('a number saved with three decimals opens with its comma: it is a number, not something typed', async () => {
      expect((await figure(2.375)).box().value).toBe('2,375');
    });
  });

  // As wide as its words, over the lines they need: a line as wide as the one after the pill cut «…de parte d» with room
  // to spare. Its width is measured in a browser (screens-text-fits.spec.ts).
  it('each piece of text is a box of as many lines as its words need', async () => {
    const s = await setup('Happy birthday from all of us, {{input.customer_name}}!');
    const boxes = s.wrapper.findAll('[data-testid^="vb-text-"]');
    expect(boxes.map((box) => box.element.tagName)).toEqual(['TEXTAREA', 'TEXTAREA']);
    expect(boxes.map((box) => box.attributes('rows'))).toEqual(['1', '1']);
  });

  it('a value is one line of text: Enter writes no break, and a pasted one is a space', async () => {
    const s = await setup('');
    const box = s.find('vb-text-0');
    const enter = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true, bubbles: true });
    box.element.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true);
    (box.element as HTMLTextAreaElement).value = 'Call Ana\r\n  about the terrace\n';
    await box.trigger('input');
    expect(s.emitted()).toEqual(['Call Ana about the terrace ']);
  });

  it('a value that came with line breaks shows them as spaces and keeps them until it is edited', async () => {
    const s = await setup('Hi,\n\nsee you soon');
    expect(s.texts()).toEqual(['Hi, see you soon']);
    expect(s.emitted()).toEqual([]);
  });

  it('«Insert data» is its «+» alone, named and titled on hover (hub#2683)', async () => {
    const insert = (await setup('')).find('vb-insert');
    expect([insert.text(), insert.attributes('aria-label'), insert.attributes('title')]).toEqual(['', 'Insert data', 'Insert data']);
  });

  it('«Insert data» adds the picked datum: alone it keeps its type, with text it makes a sentence', async () => {
    const alone = await setup('');
    await click(alone.find('vb-insert').element);
    await settle();
    expect(alone.emitted()).toEqual(['input.customer_name']);
    const after = await setup('Call ');
    await click(after.find('vb-insert').element);
    await settle();
    expect(after.emitted()).toEqual(['Call {{input.customer_name}}']);
  });

  it('a pick that is cancelled changes nothing', async () => {
    const s = await setup('Hi', async () => null);
    await click(s.find('vb-insert').element);
    await settle();
    expect(s.emitted()).toEqual([]);
  });

  it('× takes a pill out and joins the text around it', async () => {
    const s = await setup('Call {{input.customer_name}} now');
    const unpill = s.find('vb-unpill-1');
    expect(unpill.attributes('title')).toBeDefined();
    expect(unpill.attributes('title')).toBe(unpill.attributes('aria-label'));
    await click(unpill.element);
    expect(s.emitted()).toEqual(['Call  now']);
  });

  it('shows the server’s refusal of this value', async () => {
    const m = await mountFlow(ValueBox, { props: { modelValue: '', label: 'Title', testid: 'vb', steps: [], catalog: null, pick: async () => null, errorText: 'Required.' } });
    expect(m.find('vb-error').text()).toBe('Required.');
  });

  describe('a closed list (a task’s priority, hub#2729)', () => {
    const OPTIONS = [
      { value: 'low', label: 'Low' },
      { value: 'high', label: 'High' },
    ];
    async function choice(modelValue: unknown, pick: () => Promise<string | null> = async () => 'input.priority') {
      const m = await mountFlow(ValueBox, { props: { modelValue, label: 'Priority', testid: 'vb', steps: TASK_STEPS, catalog: TASK_CATALOG, pick, options: OPTIONS } });
      const emitted = () => (m.wrapper.emitted('update:modelValue') ?? []).map(([value]) => value);
      return { ...m, emitted };
    }

    it('is chosen by the words of its values, never typed as the action keeps them', async () => {
      const s = await choice('high');
      const select = s.find('vb-choice');
      expect((select.element as unknown as { value: string }).value).toBe('high');
      expect(select.findAll('ion-select-option').map((option) => [(option.element as unknown as { value: string }).value, option.text()])).toEqual([
        ['low', 'Low'],
        ['high', 'High'],
      ]);
      expect(s.wrapper.find('[data-testid="vb-text-0"]').exists()).toBe(false);
      await ionValue(select.element, 'low');
      expect(s.emitted()).toEqual(['low']);
    });

    it('takes a datum instead with «Insert data», shown as its pill until it is taken out', async () => {
      const empty = await choice('');
      await click(empty.find('vb-insert').element);
      await settle();
      expect(empty.emitted()).toEqual(['input.priority']);
      const picked = await choice('input.priority');
      expect(picked.wrapper.find('[data-testid="vb-choice"]').exists()).toBe(false);
      expect(picked.find('vb-pill-1').text()).toBe('Priority');
    });

    it('a long one (the countries) is searched by its names, in the order of the language', async () => {
      const countries = ['ES', 'DE', 'FR', 'IT', 'PT', 'GB', 'IE', 'NL', 'BE', 'AT', 'CH', 'SE', 'AD'].map((value) => ({ value, label: `Country ${value}` }));
      countries[0] = { value: 'ES', label: 'Spain' };
      countries[12] = { value: 'AD', label: 'Andorra' };
      const m = await mountFlow(ValueBox, { props: { modelValue: 'ES', label: 'Country', testid: 'vb', steps: [], catalog: null, pick: async () => null, options: countries } });
      const combo = m.wrapper.findComponent(Combo);
      expect(combo.props('modelValue')).toEqual({ id: 'ES', label: 'Spain' });
      expect((combo.props('options') as { label: string }[]).map((option) => option.label).slice(0, 2)).toEqual(['Andorra', 'Country AT']);
      expect(m.wrapper.find('[data-testid="vb-choice"]').exists()).toBe(false);
      combo.vm.$emit('update:modelValue', { id: 'AD', label: 'Andorra' });
      expect((m.wrapper.emitted('update:modelValue') ?? []).map(([value]) => value)).toEqual(['AD']);
    });

    it('a yes or a no is chosen as Yes or No and kept as a yes or a no, never the text «true»', async () => {
      const yesNo = [
        { value: true, label: 'Yes' },
        { value: false, label: 'No' },
      ];
      const m = await mountFlow(ValueBox, { props: { modelValue: true, label: 'On behalf of customer', testid: 'vb', steps: [], catalog: null, pick: async () => null, options: yesNo } });
      const select = m.find('vb-choice');
      expect(select.findAll('ion-select-option').map((option) => option.text())).toEqual(['Yes', 'No']);
      expect((select.element as unknown as { value: string }).value).toBe('true');
      expect(m.wrapper.find('[data-testid="vb-text-0"]').exists()).toBe(false);
      await ionValue(select.element, 'false');
      expect((m.wrapper.emitted('update:modelValue') ?? []).map(([value]) => value)).toEqual([false]);
    });

    it('a value that is not one of the list is shown as it is, to be corrected', async () => {
      const s = await choice('High');
      expect(s.wrapper.find('[data-testid="vb-choice"]').exists()).toBe(false);
      expect((s.find('vb-text-0').element as HTMLInputElement).value).toBe('High');
    });
  });

  // hub#4828: what starts it changed, and the question kept a datum the new event did not bring, without a word.
  describe('a datum the last event of what starts it did not bring', () => {
    async function asked(sample: Record<string, unknown> | null) {
      const provide = {
        [EVENT_SAMPLE as symbol]: { sample: shallowRef(sample), state: shallowRef<SampleState>(sample ? 'found' : 'missing'), error: shallowRef(null), reload: async () => undefined },
        [TRIGGER_EVENT as symbol]: computed(() => 'customer.customer.created'),
      };
      const modelValue = '¿Bien el cobro de {{input.total}} a {{input.name}}?';
      return mountFlow(ValueBox, { locale: 'es', provide, props: { modelValue, label: 'La pregunta', testid: 'vb', steps: [], catalog: null, pick: async () => null } });
    }
    const marked = (m: Awaited<ReturnType<typeof asked>>) => m.wrapper.findAll('.flow-value__pill').map((pill) => pill.classes('flow-value__pill--unbrought'));

    it('is marked in its pill and said under the value', async () => {
      const m = await asked({ name: 'Ana' });
      expect(m.find('vb-unbrought').text()).toBe('La última vez que pasó «se crea una ficha de cliente» no trajo «Total». Si no lo trae nunca, elige otro dato o quítalo.');
      expect(marked(m)).toEqual([true, false]);
    });

    it('nothing is said while that event has not happened in the business', async () => {
      const m = await asked(null);
      expect(m.find('vb-unbrought').exists()).toBe(false);
      expect(marked(m)).toEqual([false, false]);
    });
  });
});
