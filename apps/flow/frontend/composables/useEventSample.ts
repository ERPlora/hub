// `useEventSample(event)`: the last time `event` really happened in this business (`flow.event.sample`), for the
// examples «Which data?» puts beside each datum it brought (FLOW-F11): an amount as the server says it in its currency
// («1,50 €»), never the cents it keeps. `null` without an event, until it is read, when none happened yet or when it
// cannot be read: the picker still offers the earlier steps' data.
import { useLiveClient } from '@erplora/ui/sdk';
import { type ShallowRef, shallowRef, watch } from 'vue';

import type { SampleOut } from '../operations/dry_run';

/** What `sample` brought, with each amount (`input.total`, `input.before.amount`) in the words the server gives. */
function amountsSaid(sample: SampleOut): Record<string, unknown> {
  const out = structuredClone(sample.payload);
  for (const [path, said] of Object.entries(sample.amounts)) {
    const keys = path.split('.').slice(1);
    const last = keys.pop() ?? '';
    const holder = keys.reduce<unknown>((at, key) => (at !== null && typeof at === 'object' ? (at as Record<string, unknown>)[key] : undefined), out);
    if (holder !== null && typeof holder === 'object' && last in holder) (holder as Record<string, unknown>)[last] = said;
  }
  return out;
}

export function useEventSample(event: () => string): ShallowRef<Record<string, unknown> | null> {
  const client = useLiveClient();
  const sample = shallowRef<Record<string, unknown> | null>(null);
  watch(
    event,
    async (name) => {
      sample.value = null;
      if (!name) return;
      try {
        const answer = await client.api.call('flow.event.sample', { event: name });
        if (event() === name) sample.value = answer.found ? amountsSaid(answer) : null;
      } catch {
        // Without an example the picker still offers the earlier steps' data; nothing to say here.
      }
    },
    { immediate: true },
  );
  return sample;
}
