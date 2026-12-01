import { describe, expect, it } from 'vitest';

import { click, mountFlow } from '../__tests__/mount-flow';
import InsertButton from './InsertButton.vue';

describe('InsertButton', () => {
  it('is only its «+», named «Insert data» for the screen reader and on hover, in each language, and passes the tap on', async () => {
    let taps = 0;
    const m = await mountFlow(InsertButton, { props: { 'data-testid': 'x-insert', onClick: () => (taps += 1) } });
    const button = m.find('x-insert');
    expect(button.element.tagName).toBe('ION-BUTTON');
    expect([button.text(), button.attributes('aria-label'), button.attributes('title')]).toEqual(['', 'Insert data', 'Insert data']);
    expect(button.find('[slot="icon-only"]').exists()).toBe(true);
    await click(button.element);
    expect(taps).toBe(1);
    const es = (await mountFlow(InsertButton, { locale: 'es', props: { 'data-testid': 'x-insert' } })).find('x-insert');
    expect([es.attributes('aria-label'), es.attributes('title')]).toEqual(['Insertar un dato', 'Insertar un dato']);
  });
});
