<script setup lang="ts">
// «Void «<item>»» (SALE-F20): what voiding a line already sent to the kitchen means, the one-tap reasons
// (they write the reason), the box to type another, and «Void item» (destructive), which waits for a
// reason. Whoever voids with a manager's approval reads so for as long as it is open, as in Sales' «Void» (BASE-F84).
// The page voids it (`sale.order.void_line`); a refusal is read here. Opens blank, and a reason typed or picked and
// not voided asks «Discard changes?» before the sheet closes.
import { InlineFeedback } from '@erplora/ui/components';
import { IonButton } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';

import { useUnsavedFormOnOpen } from '../../../../../base/frontend/lib/unsaved-changes';
import { useAccess } from '../../../../../base/frontend/lib/use-access';
import { useT } from '../../composables/useT';
import PosSheet from './PosSheet.vue';

defineProps<{ name: string; pending: boolean; error: string | null }>();
const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ void: [reason: string] }>();

const t = useT();
const access = useAccess('sale.void_sale');
const reason = shallowRef('');
watch(open, (isOpen) => {
  if (isOpen) reason.value = '';
});

const REASONS = ['mistake', 'changed', 'soldOut', 'duplicate'] as const;
const KEYS: Record<(typeof REASONS)[number], string> = {
  mistake: 'sale.pos.voidReasonMistake',
  changed: 'sale.pos.voidReasonChanged',
  soldOut: 'sale.pos.voidReasonSoldOut',
  duplicate: 'sale.pos.voidReasonDuplicate',
};
const reasons = computed(() => REASONS.map((id) => ({ id, text: t(KEYS[id]) })));
const ready = computed(() => reason.value.trim().length > 0);
const canDismiss = useUnsavedFormOnOpen('pos-void', () => reason.value, open);
</script>

<template>
  <PosSheet
    v-model:open="open"
    :title="$t('sale.pos.voidLineOf', { name })"
    testid="pos-void"
    :can-dismiss="canDismiss"
  >
    <p
      class="pos-sheet-hint"
      data-testid="pos-void-hint"
    >
      {{ $t('sale.pos.voidLineHint') }}
    </p>
    <InlineFeedback
      v-if="access === 'approval'"
      data-testid="pos-void-approval"
    >
      {{ $t('sale.void.withApproval') }}
    </InlineFeedback>
    <div class="pos-sheet-chips">
      <button
        v-for="item in reasons"
        :key="item.id"
        type="button"
        class="pos-sheet-chip"
        :data-testid="`pos-void-reason-${item.id}`"
        :aria-pressed="reason === item.text ? 'true' : 'false'"
        @click="reason = item.text"
      >
        {{ item.text }}
      </button>
    </div>
    <textarea
      v-model="reason"
      class="pos-sheet-text"
      data-testid="pos-void-reason"
      rows="2"
      maxlength="255"
      :aria-label="$t('sale.pos.voidLineReasonPlaceholder')"
      :placeholder="$t('sale.pos.voidLineReasonPlaceholder')"
    />
    <template #foot>
      <div class="pos-sheet-foot">
        <p
          v-if="error"
          class="pos-sheet-error"
          role="alert"
          data-testid="pos-void-error"
        >
          {{ error }}
        </p>
        <ion-button
          expand="block"
          class="pos-sheet-confirm pos-sheet-danger"
          data-testid="pos-void-confirm"
          :disabled="!ready || pending"
          @click="emit('void', reason.trim())"
        >
          {{ $t('sale.pos.voidLineConfirm') }}
        </ion-button>
      </div>
    </template>
  </PosSheet>
</template>
