// `provideEventSample(event)`: the last time `event` really happened in this business (`flow.event.sample`), for the
// examples «Which data?» puts beside each datum it brought (FLOW-F11): an amount as the server says it in its currency
// («1,50 €»), never the cents it keeps. `sample` is `null` while there is none, and `state` tells why. The editor
// provides it once; what offers its data, however deep it sits, reads it with `useEventSample()`.
import { type ApiError, useLiveClient } from '@erplora/ui/sdk';
import { inject, type InjectionKey, provide, type ShallowRef, shallowRef, watch } from 'vue';

import type { SampleOut } from '../../../../frontend/generated/operation-types/flow';

/** `none`: it does not start on an event, or none is chosen; `missing`: the event never happened here. */
export type SampleState = 'none' | 'loading' | 'found' | 'missing' | 'failed';

export interface EventSample {
  sample: ShallowRef<Record<string, unknown> | null>;
  state: ShallowRef<SampleState>;
  error: ShallowRef<ApiError | null>;
  reload: () => Promise<void>;
}

export const EVENT_SAMPLE: InjectionKey<EventSample> = Symbol('flow.eventSample');

/** What `sample` brought, with each amount (`input.total`, `input.before.amount`) in the words the server gives. */
function amountsSaid(sample: SampleOut): Record<string, unknown> {
  const out = structuredClone(sample.payload);
  for (const [path, said] of Object.entries(sample.amounts)) {
    const keys = path.split('.').slice(1);
    const last = keys.pop() ?? '';
    const holder = keys.reduce<unknown>((at, key) => (at !== null && typeof at === 'object' ? (at as Record<string, unknown>)[key] : undefined), out);
    if (holder !== null && typeof holder === 'object') (holder as Record<string, unknown>)[last] = said;
  }
  return out;
}

export function provideEventSample(event: () => string): EventSample {
  const client = useLiveClient();
  const sample = shallowRef<Record<string, unknown> | null>(null);
  const state = shallowRef<SampleState>('none');
  const error = shallowRef<ApiError | null>(null);

  async function reload(): Promise<void> {
    const name = event();
    sample.value = null;
    error.value = null;
    state.value = name ? 'loading' : 'none';
    if (!name) return;
    try {
      const answer = await client.api.call('flow.event.sample', { event: name });
      if (event() !== name) return;
      sample.value = answer.found ? amountsSaid(answer) : null;
      state.value = answer.found ? 'found' : 'missing';
    } catch (failure) {
      if (event() !== name) return;
      error.value = failure as ApiError;
      state.value = 'failed';
    }
  }

  watch(event, reload, { immediate: true });
  const read: EventSample = { sample, state, error, reload };
  provide(EVENT_SAMPLE, read);
  return read;
}

/** The one the editor provides; outside it, none. */
export function useEventSample(): EventSample {
  return inject(EVENT_SAMPLE, () => ({ sample: shallowRef(null), state: shallowRef<SampleState>('none'), error: shallowRef(null), reload: async () => {} }), true);
}
