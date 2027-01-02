// What the automation reads of the event that starts it and the last such event did not bring (WORKBOOK FLOW-F10,
// F11), by the example the editor reads (`useEventSample`): marked where it is read, said above the editor, and its place
// opened once what starts the automation changes. An example does not say all an event may bring, so nothing refuses it.
import { computed, type ComputedRef, inject, type InjectionKey, provide, watch } from 'vue';

import { askedIfPresent, notBrought, placesNotBrought } from '../lib/brought';
import type { FlowDocument } from '../lib/document';
import { eventLabel, quoted } from '../lib/phrasing';
import type { CatalogOut } from '../../../../frontend/generated/operation-types/flow';
import { type EventSample, useEventSample } from './useEventSample';
import { usePhrasing } from './usePhrasing';

/** The data of the event the automation being edited asks whether they came: the editor provides them with its notice. */
const ASKED_IF_PRESENT: InjectionKey<ComputedRef<Set<string>>> = Symbol('flow.askedIfPresent');

/** What of the data of the event a value reads the last such event did not bring; none while there is no such event,
 *  nor one the automation asks whether it came. */
export function useNotBrought(): (value: unknown) => string[] {
  const { sample } = useEventSample();
  const asked = inject(ASKED_IF_PRESENT, null);
  return (value) => notBrought(value, sample.value, asked?.value);
}

interface Editing {
  doc: () => FlowDocument;
  /** The example of the event, as the editor provides it. */
  read: EventSample;
  catalog: () => CatalogOut | null;
  /** Opens a place: `trigger` or a step by its id. */
  open: (place: string) => void;
}

/** What is said above the editor while `doc` reads data the last event did not bring (`''` while it reads none); once
 *  the event it starts on changes and that event's example comes, the first place that reads one opens. */
export function useNotBroughtNotice(at: Editing): ComputedRef<string> {
  const phrasing = usePhrasing();
  const event = (): string => {
    const trigger = at.doc().trigger;
    return trigger.kind === 'event' ? trigger.event : '';
  };
  const places = computed(() => placesNotBrought(at.doc(), at.read.sample.value));
  provide(ASKED_IF_PRESENT, computed(() => askedIfPresent(at.doc())));

  let changed = false;
  watch(event, (now) => (changed = !!now));
  watch(at.read.state, (now) => {
    if (!changed || now === 'loading') return;
    changed = false;
    const [first] = places.value;
    if (now === 'found' && first) at.open(first);
  });

  return computed(() => {
    if (!places.value.length) return '';
    const p = phrasing.value;
    return p.t('flow.editor.notBrought', { event: quoted(eventLabel(event(), at.catalog(), p), p) });
  });
}
