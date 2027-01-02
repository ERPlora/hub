// A step of another app as the charge sheet sees it (lib/checkout/steps.ts): it paints what it is given, says what it
// adds whenever `adds` changes, says it is ready once `ready` is (at once, by default), and records its parts of a
// charged sale with `record`.
import { defineComponent, h, watch } from 'vue';

import type { Added, StepPart } from '../../../lib/checkout/steps';
import type { SaleOut } from '../../../../../../frontend/generated/operation-types/sale';

export type Recorder = (sale: SaleOut, key: string, parts: readonly StepPart[]) => Promise<void>;

/** Paints «<total>/<discount>/<method id>/<tendered>/<payment>/<locked>/<who serves, or me>» under `testid`. */
export function fakeStep(testid: string, { adds, record, ready = () => true }: { adds: () => Added; record: Recorder; ready?: () => boolean }) {
  return defineComponent({
    props: {
      total: { type: Number, required: true },
      discount: { type: Number, required: true },
      method: { type: Object, required: true },
      tendered: { type: Number, required: true },
      payment: { type: Number, required: true },
      locked: { type: Boolean, required: true },
      staffId: { type: String, default: null },
    },
    emits: ['update:added', 'ready'],
    setup(props, { emit, expose }) {
      watch(adds, (now) => emit('update:added', now), { immediate: true });
      watch(ready, (now) => now && emit('ready'), { immediate: true });
      expose({ afterCharge: record });
      return () =>
        h(
          'p',
          { 'data-testid': testid },
          `${props.total}/${props.discount}/${(props.method as { id: string }).id}/${props.tendered}/${props.payment}/${props.locked}/${props.staffId ?? 'me'}`,
        );
    },
  });
}
