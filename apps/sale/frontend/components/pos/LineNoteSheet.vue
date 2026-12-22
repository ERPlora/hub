<script setup lang="ts">
// «Note on <item>» (SALE-F13): the quick-note chips, the box (up to 255 characters) with what the line
// already says, «The kitchen reads this note on the ticket.», and «Remove» | «Save». Saving trims the
// text; an empty note (or «Remove») takes it off. The page writes it (`sale.order.update_line`); a
// refusal is read here, over the buttons. The box starts again from the line's note on every opening, and a note or an
// allergy changed and not saved asks «Discard changes?» before the sheet closes.
import { AllergenSelect, type AllergenCode } from '@erplora/ui/components';
import { IonButton } from '@ionic/vue';
import { shallowRef, watch } from 'vue';

import { useUnsavedFormOnOpen } from '../../../../../base/frontend/lib/unsaved-changes';
import PosSheet from './PosSheet.vue';
import PosSheetRefusal from './PosSheetRefusal.vue';
import QuickNoteChips from './QuickNoteChips.vue';

const props = withDefaults(
  defineProps<{ name: string; note: string; pending: boolean; error: string | null; allergyEnabled?: boolean; allergy?: AllergenCode[] }>(),
  { allergyEnabled: false, allergy: () => [] },
);
const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ save: [change: { note: string; allergy?: AllergenCode[] }] }>();

const text = shallowRef(props.note);
const selectedAllergy = shallowRef<AllergenCode[]>([...props.allergy]);
watch(
  () => [open.value, props.note, props.allergy] as const,
  ([isOpen, note, allergy]) => {
    if (!isOpen) return;
    text.value = note;
    selectedAllergy.value = [...allergy];
  },
);

const canDismiss = useUnsavedFormOnOpen('pos-note', () => ({ text: text.value, allergy: selectedAllergy.value }), open);

function save(note: string): void {
  emit('save', { note, allergy: props.allergyEnabled ? selectedAllergy.value : undefined });
}
</script>

<template>
  <PosSheet
    v-model:open="open"
    :title="$t('sale.pos.lineNoteOf', { name })"
    testid="pos-note"
    :can-dismiss="canDismiss"
  >
    <AllergenSelect
      v-if="allergyEnabled"
      v-model="selectedAllergy"
      :label="$t('sale.pos.customerAllergy')"
      :helper-text="$t('sale.pos.customerAllergyHint')"
      :disabled="pending"
      testid="pos-note-allergy"
    />
    <QuickNoteChips v-model="text" />
    <textarea
      v-model="text"
      class="pos-sheet-text"
      data-testid="pos-note-text"
      rows="3"
      maxlength="255"
      :aria-label="$t('sale.pos.lineNote')"
      :placeholder="$t('sale.pos.lineNotePlaceholder')"
    />
    <p
      class="pos-sheet-hint"
      data-testid="pos-note-hint"
    >
      {{ $t('sale.pos.lineNoteHint') }}
    </p>
    <template #foot>
      <div class="pos-sheet-foot">
        <PosSheetRefusal
          :error="error"
          testid="pos-note-error"
          :holds="{ text, selectedAllergy }"
        />
        <div class="pos-sheet-actions">
          <ion-button
            fill="clear"
            color="medium"
            data-testid="pos-note-remove"
            :disabled="pending"
            @click="save('')"
          >
            {{ $t('sale.pos.lineNoteRemove') }}
          </ion-button>
          <ion-button
            class="pos-sheet-confirm"
            data-testid="pos-note-save"
            :disabled="pending"
            @click="save(text.trim())"
          >
            {{ $t('sale.pos.lineNoteSave') }}
          </ion-button>
        </div>
      </div>
    </template>
  </PosSheet>
</template>
