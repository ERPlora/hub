<script setup lang="ts">
// The sort-categories window (WORKBOOK «Categorías», INVENTORY-F37): every category in the till's order, one per row,
// dragged by its handle or moved with «Move up» / «Move down». «Save» sends the whole strip at once
// (inventory.category.reorder); the table and the till pick the new order up through the stream. A strip that changed
// meanwhile is refused whole and the window loads the current list again; another refusal keeps the moved order.
import { EmptyState, FormModal, InlineFeedback, ReorderList } from '@erplora/ui/components';
import { ApiError, type OutputOf, useCommand, useLiveClient } from '@erplora/ui/sdk';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonSpinner } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useUnsavedForm } from '../../../../base/frontend/lib/unsaved-changes';

type Category = OutputOf<'inventory.category.list'>['rows'][number];

const open = defineModel<boolean>('open', { default: false });
const client = useLiveClient();
const reorder = useCommand('inventory.category.reorder');

const order = ref<Category[]>([]);
const original = ref<string[]>([]);
const loading = ref(false);
const loadError = ref('');

const error = computed(() => reorder.error.value);
const pending = computed(() => reorder.pending.value);
const items = computed(() => order.value.map((c) => ({ id: c.id, label: c.name })));
const submitDisabled = computed(() => loading.value || !!loadError.value || order.value.length === 0);

/** Every category in the till's order, a page at a time (the list caps at 100). */
async function load(): Promise<void> {
  loading.value = true;
  loadError.value = '';
  const all: Category[] = [];
  try {
    let total = Infinity;
    while (all.length < total) {
      const res = await client.api.call('inventory.category.list', { sort: 'order', limit: 100, offset: all.length });
      total = res.total;
      all.push(...res.rows);
      if (res.rows.length === 0) break;
    }
    order.value = all;
    original.value = all.map((c) => c.id);
  } catch (failure) {
    loadError.value = failure instanceof Error ? failure.message : String(failure);
  } finally {
    loading.value = false;
  }
}

watch(open, (isOpen) => {
  if (!isOpen) return;
  reorder.error.value = null;
  void load();
}, { immediate: true });

function onReorder(ids: string[]): void {
  const byId = new Map(order.value.map((c) => [c.id, c]));
  order.value = ids.map((id) => byId.get(id)).filter((c): c is Category => c !== undefined);
}

async function save(): Promise<void> {
  try {
    await reorder.run({ categories: order.value.map((c) => ({ id: c.id })) });
    open.value = false;
  } catch (failure) {
    // Refused whole because the strip changed meanwhile: load the current list again, the reason stays on screen.
    if (failure instanceof ApiError && failure.code === 'inventory.category_reorder_mismatch') await load();
  }
}

const canDismiss = useUnsavedForm(
  'inventory-category-reorder',
  () => (open.value ? order.value.map((c) => c.id) : []),
  () => (open.value ? original.value : []),
);
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    :title="$t('inventory.categories.reorder.title')"
    testid="inventory-category-reorder"
    :submit-label="$t('inventory.common.save')"
    :cancel-label="$t('inventory.common.cancel')"
    :pending="pending"
    :error="error"
    :submit-disabled="submitDisabled"
    @submit="save"
  >
    <div
      v-if="loading"
      class="ion-text-center ion-padding"
      data-testid="inventory-category-reorder-loading"
    >
      <ion-spinner name="crescent" />
      <p>{{ $t('inventory.common.loading') }}</p>
    </div>
    <InlineFeedback
      v-else-if="loadError"
      tone="danger"
      data-testid="inventory-category-reorder-load-error"
    >
      {{ loadError }}
      <template #actions>
        <ion-button
          fill="clear"
          data-testid="inventory-category-reorder-retry"
          :aria-label="$t('inventory.live.retry')"
          :title="$t('inventory.live.retry')"
          @click="load"
        >
          <HubIcon
            slot="icon-only"
            name="ion:refresh-outline"
          />
        </ion-button>
      </template>
    </InlineFeedback>
    <EmptyState
      v-else-if="order.length === 0"
      icon="file-tray-outline"
      :heading="$t('inventory.categories.empty')"
    />
    <ReorderList
      v-else
      :items="items"
      :disabled="pending"
      testid="inventory-category-reorder-strip"
      @reorder="onReorder"
    />
  </FormModal>
</template>
