<script setup lang="ts">
// «Park check» (SALE-F17 step 2): the hint, the optional title — the check's own (its table's, or the one it was
// given) or, without one, the time in the reader's language; pre-selected so typing replaces it — and «Cancel» | «Park this check» (Enter too). The page parks it
// (`sale.order.set_label`) and releases the screen; a refusal is read here and the check stays. A title changed and not
// parked asks «Discard changes?» before the sheet closes.
import { IonButton } from '@ionic/vue';
import { nextTick, shallowRef, useTemplateRef, watch } from 'vue';

import { useUnsavedFormOnOpen } from '../../../../../base/frontend/lib/unsaved-changes';
import { useLocale } from '../../composables/useT';
import PosSheet from './PosSheet.vue';
import PosSheetRefusal from './PosSheetRefusal.vue';
import { parkedTitle } from './till';
import { useBusinessZone } from '../../../../../base/frontend/lib/zone';

const props = defineProps<{
  /** The title the check has; empty without one. */
  label: string;
  pending: boolean;
  error: string | null;
}>();
const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ park: [label: string] }>();

const locale = useLocale();
const zone = useBusinessZone();
const typed = shallowRef('');
const field = useTemplateRef<HTMLInputElement>('field');

watch(
  open,
  async (isOpen) => {
    if (!isOpen) return;
    typed.value = parkedTitle(props.label, locale.value, zone.value);
    await nextTick();
    field.value?.focus();
    field.value?.select();
  },
  { immediate: true },
);

const canDismiss = useUnsavedFormOnOpen('pos-park', () => typed.value, open);

function park(): void {
  if (!props.pending) emit('park', typed.value.trim());
}
</script>

<template>
  <PosSheet
    v-model:open="open"
    :title="$t('sale.pos.parkTitle')"
    testid="pos-park"
    :can-dismiss="canDismiss"
  >
    <p
      class="pos-sheet-hint"
      data-testid="pos-park-hint"
    >
      {{ $t('sale.pos.parkNameHint') }}
    </p>
    <input
      ref="field"
      v-model="typed"
      class="pos-sheet-text"
      data-testid="pos-park-name"
      type="text"
      maxlength="120"
      :placeholder="$t('sale.pos.parkNamePlaceholder')"
      :aria-label="$t('sale.pos.parkNameLabel')"
      @keydown.enter.prevent="park"
    >
    <template #foot="{ close }">
      <div class="pos-sheet-foot">
        <PosSheetRefusal
          :error="error"
          testid="pos-park-error"
          :holds="typed"
        />
        <div class="pos-sheet-actions">
          <ion-button
            fill="clear"
            color="medium"
            data-testid="pos-park-cancel"
            @click="close"
          >
            {{ $t('sale.pos.cancel') }}
          </ion-button>
          <ion-button
            class="pos-sheet-confirm"
            data-testid="pos-park-confirm"
            :disabled="pending"
            @click="park"
          >
            {{ $t('sale.pos.parkCurrentSale') }}
          </ion-button>
        </div>
      </div>
    </template>
  </PosSheet>
</template>
