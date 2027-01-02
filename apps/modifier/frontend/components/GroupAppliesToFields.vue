<script setup lang="ts">
// The group form's «Applies to» (MODIFIER-F05): «Categories» and «Products», Inventory's live ones read once, as the
// form opens (`modifier.link.catalog`), several marked in each; a product by its name and its SKU, since two may share
// a name. Once read, what the group already carries comes marked
// and is said once (`loaded`), so the form knows what changed; while it reads both lists wait, and a failed read says
// so under them and leaves them closed.
import { InlineFeedback } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { IonNote, IonSelect, IonSelectOption } from '@ionic/vue';
import { ref, shallowRef } from 'vue';

import { useT } from '../composables/useT';
import type { CatalogEntryOut, LinkCatalogOut } from '../../../../frontend/generated/operation-types/modifier';

export interface AppliesTo {
  category_ids: string[];
  product_ids: string[];
}

const props = defineProps<{
  /** The group whose links come marked; `null` = a new group, nothing marked. */
  groupId: string | null;
}>();

const selection = defineModel<AppliesTo>({ required: true });
const emit = defineEmits<{ loaded: [marked: AppliesTo] }>();

const t = useT();
const client = useLiveClient();
const catalog = shallowRef<LinkCatalogOut | null>(null);
const loading = ref(true);
const failed = ref(false);

const marked = (entries: CatalogEntryOut[]): string[] => entries.filter((entry) => entry.linked).map((entry) => entry.id);

async function load(): Promise<void> {
  try {
    const answer = await client.api.call('modifier.link.catalog', props.groupId ? { group_id: props.groupId } : {});
    catalog.value = answer;
    const carried = { category_ids: marked(answer.categories), product_ids: marked(answer.products) };
    selection.value = carried;
    emit('loaded', carried);
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}
void load();

function pick(list: keyof AppliesTo, value: unknown): void {
  selection.value = { ...selection.value, [list]: Array.isArray(value) ? value.map(String) : [] };
}
</script>

<template>
  <section
    class="ep-form-fields"
    data-testid="modifier-group-form-applies"
    :aria-busy="loading ? 'true' : 'false'"
  >
    <ion-note
      role="heading"
      aria-level="3"
    >
      {{ t('modifier.sheet.appliesTo') }}
    </ion-note>
    <ion-select
      data-testid="modifier-group-form-categories"
      :label="t('modifier.groups.form.categories')"
      label-placement="floating"
      fill="outline"
      mode="md"
      interface="popover"
      multiple
      :value="selection.category_ids"
      :disabled="!catalog"
      @ion-change="pick('category_ids', $event.detail.value)"
    >
      <ion-select-option
        v-for="category in catalog?.categories ?? []"
        :key="category.id"
        :value="category.id"
      >
        {{ category.name }}
      </ion-select-option>
    </ion-select>
    <ion-select
      data-testid="modifier-group-form-products"
      :label="t('modifier.groups.form.products')"
      label-placement="floating"
      fill="outline"
      mode="md"
      interface="popover"
      multiple
      :value="selection.product_ids"
      :disabled="!catalog"
      @ion-change="pick('product_ids', $event.detail.value)"
    >
      <ion-select-option
        v-for="product in catalog?.products ?? []"
        :key="product.id"
        :value="product.id"
      >
        {{ `${product.name} (${product.sku})` }}
      </ion-select-option>
    </ion-select>
    <InlineFeedback
      v-if="failed"
      tone="danger"
      role="alert"
      data-testid="modifier-group-form-applies-error"
    >
      {{ t('modifier.sheet.linksError') }}
    </InlineFeedback>
  </section>
</template>
