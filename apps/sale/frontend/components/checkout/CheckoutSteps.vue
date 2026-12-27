<script setup lang="ts">
// The steps the apps on add to the charge (SALE-F39; today the «Tip» row of Tips), between the amount and the tenders.
// Sales follows `sale.checkout.steps` live — an app turned on brings its step, one turned off takes it away — and mounts
// each step's component of its app by its name (`lib/app-components.ts`), knowing it only by the contract of
// lib/checkout/steps.ts. What they add to the payment being taken is added up, each one's part kept by its key
// (`update:added`). Once the sale is charged, `afterCharge` has each step record what it added to each payment; when one
// cannot, its own words stay here with «Retry», which asks only that one again, and «Close», which leaves it so (the
// sale is charged: the app records it later). `done` comes when
// they are all recorded or closed. A step whose app lacks its component is left out and logged. One whose file is gone
// after a deploy loads the page again (the check is kept on the device); one whose code still does not arrive is left
// out, and the sheet says whose part did not load with «Retry»; the others stay. While the list loads there is none. Each step stays hidden until it says it has what it
// shows (`ready`), and `ready` comes once the list is read and every step has: the sheet paints its tenders with them.
import { InlineFeedback } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { type Component, computed, type ComponentPublicInstance, reactive, shallowRef, watch } from 'vue';

import { appComponent, loadedComponent, type LoadAgain } from '../../../../../base/frontend/lib/app-components';
import { type Added, allAdded, NOTHING_ADDED, partsOf, type StepHandle, type StepProps } from '../../lib/checkout/steps';
import type { SaleOut } from '../../operations/sales';
import type { CheckoutStepOut } from '../../operations/checkout-steps';

const props = defineProps<
  StepProps & {
    /** No payment is being taken (a split charge already covered): the rows stay mounted, hidden, to record theirs. */
    idle?: boolean;
  }
>();
/** What each step is mounted with: the contract of lib/checkout/steps.ts, nothing else. */
const stepProps = computed<StepProps>(() => ({
  total: props.total,
  discount: props.discount,
  method: props.method,
  tendered: props.tendered,
  payment: props.payment,
  staffId: props.staffId,
  locked: props.locked,
}));
const emit = defineEmits<{ 'update:added': [added: Added]; ready: []; done: [] }>();

const read = useLive('sale.checkout.steps', {});

/** Each step's component, made once; `null`: its app has no such component. */
const made = new Map<string, Component | null>();
/** The steps whose code did not arrive, each with how to load the page again for it: they leave the tree, and Vue drops
 *  the failure of an unmounted loader instead of throwing it again. */
const lost = reactive(new Map<string, LoadAgain>());

function componentOf(step: CheckoutStepOut): Component | null {
  if (!made.has(step.key)) {
    const component = loadedComponent(appComponent(step.app, step.component), (error, loadAgain) => {
      console.warn(`sale: the step ${step.key} of the charge could not load its component`, error);
      lost.set(step.key, loadAgain);
    });
    if (!component) console.warn(`sale: the step ${step.key} of the charge names ${step.component}, which its app does not have`);
    made.set(step.key, component);
  }
  return made.get(step.key) ?? null;
}

const steps = computed(() =>
  (read.data.value?.steps ?? []).flatMap((step) => {
    const component = componentOf(step);
    return component && !lost.has(step.key) ? [{ key: step.key, component }] : [];
  }),
);

const session = useSession();
/** The name of the app of each step that did not load, as its menu says it; `''` when the person's menu has none. */
const lostApps = computed(() =>
  (read.data.value?.steps ?? [])
    .filter((step) => lost.has(step.key))
    .map((step) => session.me.value?.menu.find((section) => section.id === step.app)?.label ?? ''),
);
const loadingAgain = shallowRef(false);

/** «Retry» over the steps that did not load: the page loads again, with all of them, once the server answers. */
async function loadAgain(): Promise<void> {
  loadingAgain.value = true;
  for (const again of lost.values()) if (await again()) return;
  loadingAgain.value = false;
}

const added = reactive(new Map<string, Added>());
watch(
  () => allAdded(steps.value.map((step) => [step.key, added.get(step.key) ?? NOTHING_ADDED] as const)),
  (now) => emit('update:added', now),
  { immediate: true },
);

/** The list's error as the sheet says it: any while nothing is read, and a refusal also over what was read, for the role
 *  of whoever charges can lose «Take payments» with the sheet open. Another failure leaves what was read in place. */
const refused = computed(() => read.error.value?.code === 'permission_denied');
const listError = computed(() => (refused.value || !read.data.value ? read.error.value : null));

/** The steps that have what they show. */
const settled = reactive(new Set<string>());
const listRead = computed(() => read.data.value !== undefined || !!read.error.value);
watch(
  () => listRead.value && steps.value.every((step) => settled.has(step.key)),
  (now) => now && emit('ready'),
  { immediate: true },
);

const handles = new Map<string, StepHandle>();
function keep(key: string, instance: Element | ComponentPublicInstance | null): void {
  if (instance && 'afterCharge' in instance) handles.set(key, instance as unknown as StepHandle);
  else handles.delete(key);
}

// ── Once the sale is charged ───────────────────────────────────────────────────────────────────
let charged: { sale: SaleOut; attemptKey: string; each: readonly Added[] } | null = null;
const failures = shallowRef<{ key: string; message: string }[]>([]);
const recording = shallowRef(false);

/** The steps of `keys` record what they added to each payment of the charged sale; what each could not, in its words. */
async function record(keys: readonly string[]): Promise<void> {
  if (!charged) return;
  const { sale, attemptKey, each } = charged;
  recording.value = true;
  const outcomes = await Promise.all(
    keys.map(async (key) => {
      try {
        await handles.get(key)?.afterCharge(sale, attemptKey, partsOf(key, sale.payments, each));
        return null;
      } catch (error) {
        return { key, message: error instanceof Error ? error.message : String(error) };
      }
    }),
  );
  recording.value = false;
  failures.value = outcomes.filter((outcome) => outcome !== null);
  if (!failures.value.length) emit('done');
}

/** The sale is charged under `attemptKey`, with what the steps added to each of its payments (`each`, in the order sent). */
function afterCharge(sale: SaleOut, attemptKey: string, each: readonly Added[]): void {
  charged = { sale, attemptKey, each };
  void record(steps.value.map((step) => step.key));
}

function retry(): void {
  void record(failures.value.map((failure) => failure.key));
}

defineExpose({ afterCharge });
</script>

<template>
  <div
    v-if="steps.length || failures.length || listError || lostApps.length"
    data-testid="sale-checkout-steps"
  >
    <InlineFeedback
      v-if="lostApps.length && !idle"
      class="ion-margin-bottom"
      tone="danger"
      data-testid="sale-checkout-steps-lost"
    >
      {{ lostApps.map((app) => (app ? $t('sale.checkout.stepLost', { app }) : $t('sale.checkout.stepLostUnnamed'))).join(' ') }}
      <template #actions>
        <ion-button
          fill="clear"
          size="small"
          data-testid="sale-checkout-steps-lost-retry"
          :disabled="loadingAgain"
          @click="loadAgain"
        >
          {{ $t('sale.live.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <InlineFeedback
      v-if="listError"
      class="ion-margin-bottom"
      tone="danger"
      data-testid="sale-checkout-steps-error"
    >
      {{ listError.message }}
      <template #actions>
        <ion-button
          v-if="!refused"
          fill="clear"
          size="small"
          data-testid="sale-checkout-steps-reload"
          @click="read.refresh()"
        >
          {{ $t('sale.live.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <component
      :is="step.component"
      v-for="step in steps"
      v-show="settled.has(step.key) && !idle"
      :key="step.key"
      v-bind="stepProps"
      :ref="(instance: Element | ComponentPublicInstance | null) => keep(step.key, instance)"
      @update:added="(now: Added) => added.set(step.key, now)"
      @ready="settled.add(step.key)"
    />
    <InlineFeedback
      v-if="failures.length"
      tone="danger"
      answers
      role="alert"
      data-testid="sale-checkout-steps-failed"
    >
      {{ failures.map((failure) => failure.message).join(' ') }}
      <template #actions>
        <ion-button
          fill="clear"
          size="small"
          data-testid="sale-checkout-steps-retry"
          :disabled="recording"
          @click="retry"
        >
          {{ $t('sale.live.retry') }}
        </ion-button>
        <ion-button
          fill="clear"
          size="small"
          color="medium"
          data-testid="sale-checkout-steps-close"
          :disabled="recording"
          @click="emit('done')"
        >
          {{ $t('sale.checkout.close') }}
        </ion-button>
      </template>
    </InlineFeedback>
  </div>
</template>
