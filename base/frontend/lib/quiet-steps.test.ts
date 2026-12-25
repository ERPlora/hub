import { describe, expect, it } from 'vitest';
import { createMemoryHistory } from 'vue-router';

import { createQuietSteps } from './quiet-steps';

function onSecondPage() {
  const history = createMemoryHistory();
  history.push('/a');
  history.push('/b');
  return history;
}

describe('a quiet step', () => {
  it('in memory it lands at once, and nobody hears of it', async () => {
    const history = onSecondPage();
    let heard = 0;
    history.listen(() => heard++);
    const steps = createQuietSteps(history, history.go.bind(history));
    const step = steps.take(-1);
    expect(steps.landed()).toBeNull();
    await step;
    expect([history.location, heard]).toEqual(['/a', 0]);
  });

  it('in the browser it is on its way until the browser says it landed', async () => {
    const history = onSecondPage();
    const steps = createQuietSteps(history, (delta) => {
      setTimeout(() => {
        history.go(delta, false);
        window.dispatchEvent(new Event('popstate'));
      }, 0);
    });
    const step = steps.take(-1);
    expect(steps.landed()).toBe(step);
    expect(history.location).toBe('/b');
    await step;
    expect(steps.landed()).toBeNull();
    expect(history.location).toBe('/a');
  });
});
