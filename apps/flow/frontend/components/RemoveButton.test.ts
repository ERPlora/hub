import { describe, expect, it } from 'vitest';

import { click, mountFlow } from '../__tests__/mount-flow';
import RemoveButton from './RemoveButton.vue';

describe('RemoveButton', () => {
  it('is only its ×, named by its label for the screen reader and on hover, and passes the tap on', async () => {
    let taps = 0;
    const m = await mountFlow(RemoveButton, {
      props: { label: 'Remove this step', 'data-testid': 'x-remove', onClick: () => (taps += 1) },
    });
    const button = m.find('x-remove');
    expect(button.element.tagName).toBe('BUTTON');
    expect(button.attributes('type')).toBe('button');
    expect(button.text()).toBe('');
    expect(button.attributes('aria-label')).toBe('Remove this step');
    expect(button.attributes('title')).toBe('Remove this step');
    expect(button.find('[name="ion:close-outline"], ion-icon').exists()).toBe(true);
    await click(button.element);
    expect(taps).toBe(1);
  });
});
