// Why there are no data of what starts the automation to choose (WORKBOOK FLOW-F10, F11): it has not happened in this
// business yet, it is being read, it could not be read, or nothing was chosen. «Which data?» and a condition's rows say
// it with this one block.
import { ApiError } from '@erplora/ui/sdk';
import { describe, expect, it, vi } from 'vitest';
import { shallowRef } from 'vue';

import { click, mountFlow } from '../__tests__/mount-flow';
import { EVENT_SAMPLE, type EventSample } from '../composables/useEventSample';
import NoDataNote from './NoDataNote.vue';

const DATUM = { path: 'steps.s1.number', group: 's1', example: undefined };
const reload = vi.fn(async () => undefined);

async function setup(state: EventSample['state']['value'] | null, choices: unknown[] = [], locale: 'en' | 'es' = 'en') {
  const error = shallowRef(state === 'failed' ? new ApiError(503, 'base.hub_busy', 'The business is busy.') : null);
  const provide = state ? { [EVENT_SAMPLE as symbol]: { sample: shallowRef(null), state: shallowRef(state), error, reload } } : {};
  return mountFlow(NoDataNote, { locale, provide, props: { choices, testid: 'here' } });
}

describe('NoDataNote', () => {
  it('says that what starts the automation has not happened yet, never to choose what is already chosen', async () => {
    const en = await setup('missing');
    expect(en.find('here-not-yet').text()).toBe('What starts this automation has not happened in your business yet. Once it does, you can choose its data here.');
    expect(en.find('here-none').exists()).toBe(false);
    const es = await setup('missing', [], 'es');
    expect(es.find('here-not-yet').text()).toBe('Lo que arranca esta automatización aún no ha pasado en tu negocio. Cuando pase, podrás elegir aquí sus datos.');
  });

  it('says it too beside the data an earlier step leaves', async () => {
    expect((await setup('missing', [DATUM])).find('here-not-yet').exists()).toBe(true);
  });

  it('asks to choose what happens first only when nothing is chosen and there is nothing else to offer', async () => {
    const m = await setup('none');
    expect(m.find('here-none').text()).toBe('There is no data to insert here yet: choose what happens first, or add an action before.');
    expect((await setup('none', [DATUM])).wrapper.text()).toBe('');
    expect((await setup(null)).find('here-none').exists()).toBe(true);
  });

  it('is loading while it is read, and says nothing once the data are there', async () => {
    const m = await setup('loading');
    expect(m.find('here-loading').text()).toBe('Loading…');
    expect(m.find('here-none').exists()).toBe(false);
    expect((await setup('found', [DATUM])).wrapper.text()).toBe('');
  });

  it('says it could not be read, and «Retry» reads it again', async () => {
    const m = await setup('failed');
    expect(m.find('here-error').attributes('data-tone')).toBe('danger');
    expect(m.find('here-none').exists()).toBe(false);
    await click(m.find('here-retry').element);
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
