<script setup lang="ts">
// APPOINTMENT-F16: block time from the agenda, as Treatwell and Fresha do: a title (empty takes the type's name), its
// type, for one professional or the whole business, a day from one time to another or whole days up to a last day, and
// how it repeats. A block that is there opens here to change it or remove it: one that repeats asks «This one only» or
// «This and the following ones», but a change of its repetition can only apply from that date on and asks nothing.
// When the answer to a new block is lost, the dialog says so, and blocking again is the same attempt, which never
// blocks the time twice.
import { ConfirmDialog, DateField, FormModal, TimeField } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonInput, IonSelect, IonSelectOption, IonToggle } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useAttemptedWrite } from '../../../../base/frontend/lib/attempted-write';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import { useT } from '../composables/useT';
import {
  type BlockDraft,
  type BlockPreset,
  type BlockScope,
  blockKinds,
  changeInput,
  createInput,
  draftOf,
  newDraft,
  onDay,
  repeatChanged,
  withTitle,
} from '../lib/blocks';
import type { BlockedTimeOut, RecurringOut } from '../../../../frontend/generated/operation-types/appointment';
import ScopeDialog from './ScopeDialog.vue';
import StaffField from './StaffField.vue';

const FREQUENCIES: readonly RecurringOut['frequency'][] = ['daily', 'weekly', 'biweekly', 'monthly'];

const props = defineProps<{
  /** The block to change; `null`: a new one from `preset`. */
  block: BlockedTimeOut | null;
  preset: BlockPreset | null;
}>();
const emit = defineEmits<{ outcome: [text: string] }>();
const open = defineModel<boolean>('open', { default: false });

const t = useT();
const create = useAttemptedWrite('appointment.blocked_time.create', 'appointment-block', () => t('appointment.block.form.unknown'));
const update = useCommand('appointment.blocked_time.update');
const removal = useCommand('appointment.blocked_time.delete');
const pending = computed(() => create.pending.value || update.pending.value || removal.pending.value);
const error = computed(() => create.error.value ?? update.error.value ?? removal.error.value);

const draft = ref<BlockDraft>(newDraft({ day: '' }));
const asking = ref<'change' | 'remove' | null>(null);
const confirmingRemoval = ref(false);
const canDismiss = useUnsavedFormOnOpen('appointment-block', () => draft.value, open);

const editing = computed(() => props.block !== null);
const repeating = computed(() => !!props.block?.series_id);
const kinds = computed(() => blockKinds(props.block));
const sent = computed(() => withTitle(draft.value, t(`appointment.block.types.${draft.value.blockType}`)));
const missingHours = computed(() => !draft.value.allDay && (!draft.value.start || !draft.value.end));
const missingUntil = computed(() => !!draft.value.repeats && !draft.value.until);
/** A whole-day block, or one with hours that ends on a later day, shows the day it ends. */
const showsLastDay = computed(() => draft.value.allDay || draft.value.lastDay !== draft.value.day);
const hint = computed(() => {
  if (missingHours.value) return t('appointment.block.form.hintHours');
  return missingUntil.value ? t('appointment.block.form.hintUntil') : undefined;
});

watch(
  () => [open.value, props.block?.id] as const,
  ([isOpen]) => {
    if (!isOpen) return;
    create.start();
    update.error.value = null;
    removal.error.value = null;
    asking.value = null;
    confirmingRemoval.value = false;
    draft.value = props.block ? draftOf(props.block) : newDraft(props.preset ?? { day: '' });
  },
  { immediate: true },
);

function set<K extends keyof BlockDraft>(name: K, value: BlockDraft[K]): void {
  draft.value = { ...draft.value, [name]: value };
}

function done(text: string): void {
  asking.value = null;
  confirmingRemoval.value = false;
  emit('outcome', text);
  open.value = false;
}

async function attempt(run: () => Promise<unknown>, text: string): Promise<void> {
  try {
    await run();
  } catch {
    asking.value = null;
    confirmingRemoval.value = false;
    return; // The dialog says why.
  }
  done(text);
}

function change(scope: BlockScope): Promise<void> {
  const block = props.block as BlockedTimeOut;
  return attempt(() => update.run(changeInput(block, sent.value, scope)), t('appointment.block.outcome.changed'));
}

function save(): void {
  const block = props.block;
  if (!block) {
    void attempt(() => create.run(createInput(sent.value)), t('appointment.block.outcome.created'));
  } else if (!repeating.value) {
    void change('one');
  } else if (repeatChanged(block, draft.value)) {
    void change('following');
  } else {
    asking.value = 'change';
  }
}

function remove(scope: BlockScope): Promise<void> {
  const id = (props.block as BlockedTimeOut).id;
  return attempt(() => removal.run({ id, scope }), t('appointment.block.outcome.removed'));
}

function askRemoval(): void {
  if (repeating.value) asking.value = 'remove';
  else confirmingRemoval.value = true;
}

function answer(scope: BlockScope): void {
  if (asking.value === 'remove') void remove(scope);
  else void change(scope);
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="appointment-block"
    :title="editing ? $t('appointment.block.form.titleEdit') : $t('appointment.block.form.titleNew')"
    :pending="pending"
    :error="error"
    :ranges="[['start', 'end']]"
    :submit-disabled="missingHours || missingUntil"
    :submit-hint="hint"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div class="ep-form-fields">
        <ion-input
          data-testid="appointment-block-title"
          :value="draft.title"
          :label="$t('appointment.block.form.title')"
          label-placement="floating"
          fill="outline"
          mode="md"
          name="title"
          :maxlength="200"
          :error-text="fieldErrors.title"
          @ion-input="set('title', String($event.detail.value ?? ''))"
        />
        <ion-select
          data-testid="appointment-block-type"
          :value="draft.blockType"
          :label="$t('appointment.block.form.type')"
          label-placement="floating"
          fill="outline"
          mode="md"
          interface="popover"
          @ion-change="set('blockType', $event.detail.value as BlockedTimeOut['block_type'])"
        >
          <ion-select-option
            v-for="kind in kinds"
            :key="kind"
            :value="kind"
          >
            {{ $t(`appointment.block.types.${kind}`) }}
          </ion-select-option>
        </ion-select>
        <StaffField
          :model-value="draft.staff"
          :service-ids="[]"
          testid="appointment-block"
          name="staff_id"
          :label="$t('appointment.block.form.who')"
          :placeholder="$t('appointment.block.form.wholeBusiness')"
          :error-text="fieldErrors.staff_id"
          @update:model-value="set('staff', $event)"
        />
        <DateField
          :model-value="draft.day"
          testid="appointment-block-day"
          :label="$t('appointment.block.form.day')"
          required
          name="start"
          :error-text="fieldErrors.start"
          @update:model-value="draft = onDay(draft, $event)"
        />
        <ion-toggle
          data-testid="appointment-block-all-day"
          label-placement="start"
          justify="space-between"
          :checked="draft.allDay"
          @ion-change="set('allDay', $event.detail.checked)"
        >
          {{ $t('appointment.block.form.allDay') }}
        </ion-toggle>
        <DateField
          v-if="showsLastDay"
          :model-value="draft.lastDay"
          testid="appointment-block-last-day"
          :label="$t('appointment.block.form.lastDay')"
          :min="draft.day"
          required
          name="end"
          :error-text="fieldErrors.end"
          @update:model-value="set('lastDay', $event)"
        />
        <template v-if="!draft.allDay">
          <TimeField
            :model-value="draft.start"
            testid="appointment-block-start"
            :label="$t('appointment.block.form.start')"
            required
            name="start"
            @update:model-value="set('start', $event)"
          />
          <TimeField
            :model-value="draft.end"
            testid="appointment-block-end"
            :label="$t('appointment.block.form.end')"
            required
            name="end"
            :error-text="fieldErrors.end"
            @update:model-value="set('end', $event)"
          />
        </template>
        <ion-select
          v-if="!editing || repeating"
          data-testid="appointment-block-repeats"
          :value="draft.repeats"
          :label="$t('appointment.block.form.repeats')"
          label-placement="floating"
          fill="outline"
          mode="md"
          interface="popover"
          @ion-change="set('repeats', $event.detail.value as RecurringOut['frequency'] | '')"
        >
          <ion-select-option
            v-if="!editing"
            value=""
          >
            {{ $t('appointment.block.form.once') }}
          </ion-select-option>
          <ion-select-option
            v-for="option in FREQUENCIES"
            :key="option"
            :value="option"
          >
            {{ $t(`appointment.series.frequency.${option}`) }}
          </ion-select-option>
        </ion-select>
        <DateField
          v-if="draft.repeats"
          :model-value="draft.until"
          testid="appointment-block-until"
          :label="$t('appointment.block.form.until')"
          :min="draft.day"
          required
          name="repeat.until"
          :error-text="fieldErrors['repeat.until']"
          @update:model-value="set('until', $event)"
        />
      </div>
    </template>
    <template #footer="{ cancel, submit }">
      <ion-button
        v-if="editing"
        fill="clear"
        color="danger"
        data-testid="appointment-block-remove"
        :aria-label="$t('appointment.block.form.remove')"
        :title="$t('appointment.block.form.remove')"
        :disabled="pending"
        @click="askRemoval"
      >
        <HubIcon
          slot="icon-only"
          name="ion:trash-outline"
        />
      </ion-button>
      <ion-button
        fill="clear"
        data-testid="appointment-block-cancel"
        :disabled="pending"
        @click="cancel"
      >
        {{ $t('appointment.block.form.cancel') }}
      </ion-button>
      <ion-button
        data-testid="appointment-block-submit"
        :disabled="pending || missingHours || missingUntil"
        @click="submit"
      >
        {{ editing ? $t('appointment.block.form.save') : $t('appointment.block.form.create') }}
      </ion-button>
    </template>
  </FormModal>
  <ScopeDialog
    :open="asking !== null"
    testid="appointment-block-scope"
    :title="asking === 'remove' ? $t('appointment.block.scope.removeTitle') : $t('appointment.block.scope.changeTitle')"
    :message="$t('appointment.block.scope.message')"
    :this-label="$t('appointment.block.scope.thisOnly')"
    :following-label="$t('appointment.block.scope.following')"
    :pending="pending"
    @update:open="(value: boolean) => !value && (asking = null)"
    @choose="answer"
  />
  <ConfirmDialog
    v-model:open="confirmingRemoval"
    testid="appointment-block-remove-confirm"
    tone="danger"
    :title="$t('appointment.block.removeDialog.title')"
    :message="$t('appointment.block.removeDialog.message', { title: block?.title ?? '' })"
    :confirm-label="$t('appointment.block.removeDialog.confirm')"
    :cancel-label="$t('appointment.block.removeDialog.keep')"
    :pending="removal.pending.value"
    @confirm="remove('one')"
    @cancel="confirmingRemoval = false"
  />
</template>

