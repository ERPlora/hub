// The line of a closed «Ask the assistant»: the step by its kind, and beneath it the start of what it asks.
import { describe, expect, it } from 'vitest';

import { mountFlow } from '../__tests__/mount-flow';
import AssistantStepTitle from './AssistantStepTitle.vue';

describe('AssistantStepTitle', () => {
  it('names the step by its kind and puts what it asks beneath, cut by the card', async () => {
    const m = await mountFlow(AssistantStepTitle, { props: { prompt: 'Resume «Cliente › Nombre»' }, locale: 'es' });
    expect(m.wrapper.find('.flow-card__title').text()).toBe('Pedírselo al asistente');
    const excerpt = m.wrapper.find('[data-testid=flow-step-prompt]');
    expect(excerpt.text()).toBe('Resume «Cliente › Nombre»');
    expect(excerpt.classes()).toContain('flow-card__excerpt');
    expect(excerpt.attributes('title'), 'cut at two lines, it gives the whole of what it asks (hub#3453)').toBe('Resume «Cliente › Nombre»');
  });

  it('without anything asked yet, only its kind', async () => {
    const m = await mountFlow(AssistantStepTitle, { props: { prompt: '' } });
    expect(m.wrapper.text()).toBe('Ask the assistant');
    expect(m.wrapper.find('[data-testid=flow-step-prompt]').exists()).toBe(false);
  });
});
