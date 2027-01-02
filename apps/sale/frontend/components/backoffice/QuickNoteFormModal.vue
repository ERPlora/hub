<script setup lang="ts">
// SALE-F36: «New quick note» (the «+» of Quick notes) or «Edit quick note» (a row's «Edit»), as the old
// table's create panel: Note (up to 80 characters) and Position, «Add» or «Save». An edit sends only
// what changed (nothing changed: it just closes). It closes once the server saved it — the live list
// paints the note —; a refusal keeps it open with what was typed (`refusal`). A new note whose answer is lost on its way
// says that it could not be confirmed, and «Add» again is the same attempt, which the server answers with the note it
// had added.
import { FormModal, missingOf, serverWhole } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { IonInput } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useAttemptedWrite } from '../../../../../base/frontend/lib/attempted-write';
import { useUnsavedFormOnOpen } from '../../../../../base/frontend/lib/unsaved-changes';

import { useT } from '../../composables/useT';
import type { QuickNoteOut } from '../../../../../frontend/generated/operation-types/sale';
import { refusal } from '../../lib/refusal';
import PositionField from './PositionField.vue';

const props = defineProps<{
  /** The note to edit; `null` adds a new one. */
  note: QuickNoteOut | null;
}>();

const open = defineModel<boolean>('open', { default: false });

const t = useT();
const create = useAttemptedWrite('sale.quick_note.create', 'sale-quick-note', () => t('sale.quickNotes.form.unconfirmed'));
const update = useCommand('sale.quick_note.update');

const text = ref('');
const order = ref('0');

const editing = computed(() => props.note !== null);
const pending = computed(() => create.pending.value || update.pending.value);
const error = computed(() => refusal(create.error.value ?? update.error.value, t('sale.quickNotes.saveFailed')));
const invalid = (message: string | undefined) => ({ 'ion-invalid': !!message, 'ion-touched': !!message });

// Every opening starts from the note being edited (or blank) and with no refusal left over.
watch(
  open,
  (isOpen) => {
    if (!isOpen) return;
    text.value = props.note?.text ?? '';
    order.value = String(props.note?.sort_order ?? 0);
    create.start();
    update.error.value = null;
  },
  { immediate: true },
);

/** The Position as the server takes it: blank is its first place, 0. */
/** The position as the server takes it (blank = 0, its first place): a whole number, or what was typed for it to refuse. */
const position = (): number => (serverWhole(order.value) ?? 0) as number;

async function save(): Promise<void> {
  const note = props.note;
  const fields = { text: text.value.trim(), sort_order: position() };
  try {
    if (!note) {
      await create.run(fields);
    } else {
      const changed = {
        ...(fields.text !== note.text ? { text: fields.text } : {}),
        ...(fields.sort_order !== note.sort_order ? { sort_order: fields.sort_order } : {}),
      };
      if (Object.keys(changed).length) await update.run({ id: note.id, ...changed });
    }
  } catch {
    return; // The dialog paints the refusal.
  }
  open.value = false;
}

const canDismiss = useUnsavedFormOnOpen('sale-quick-note-form', () => ({ text: text.value, order: order.value }), open);
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="sale-quick-note-form"
    :copy-link="editing"
    :phone-layout="editing ? 'fullscreen' : 'sheet'"
    :title="editing ? $t('sale.quickNotes.form.editTitle') : $t('sale.quickNotes.form.createTitle')"
    :submit-label="editing ? $t('sale.quickNotes.form.save') : $t('sale.quickNotes.form.add')"
    :pending="pending"
    :error="error"
    :missing="missingOf({ text })"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div
        class="sale-backoffice-form"
      >
        <ion-input
          data-testid="sale-quick-note-form-text"
          :value="text"
          :label="$t('sale.quickNotes.columns.text')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="80"
          name="text"
          :error-text="fieldErrors.text"
          :class="invalid(fieldErrors.text)"
          @ion-input="text = String($event.detail.value ?? '')"
        />
        <PositionField
          v-model="order"
          data-testid="sale-quick-note-form-order"
          name="sort_order"
          :label="$t('sale.quickNotes.columns.sortOrder')"
          :error-text="fieldErrors.sort_order"
        />
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.sale-backoffice-form {
  display: grid;
  gap: 14px;
}
</style>
