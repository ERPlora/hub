// `useTriggerEvent()`: the event the automation being edited starts on. The `input.*` of its conditions are that event's
// data, and the values its app lists for them are said by their words (FLOW-F10). The editor provides it once; a
// condition's rows, a step's line, «Which data?» and the History read it, however deep they sit.
import { computed, type ComputedRef, inject, type InjectionKey, provide } from 'vue';

export const TRIGGER_EVENT: InjectionKey<ComputedRef<string>> = Symbol('flow.triggerEvent');

export function provideTriggerEvent(event: () => string): void {
  provide(TRIGGER_EVENT, computed(event));
}

/** The event; empty outside an editor or while the automation does not start on one. */
export function useTriggerEvent(): ComputedRef<string> {
  return inject(TRIGGER_EVENT, () => computed(() => ''), true);
}
