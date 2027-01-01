<script setup lang="ts">
// «Add from the catalog» on a sheet's table (INVOICE-F47), searched with the read of its sheet (`read`). It is offered
// while Inventory or Services is on for the person and the catalog names a source they can take from (a first question
// of one row); a failed first question leaves it offered, for the search to say what fails. The search stays open after
// each choice, for the next item. One whose tax category has no rule is listed too: chosen, it is not added and the
// field says which rule is missing.
import { Combo, type ComboOption } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { HubIcon, vNativeAria } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, nextTick, shallowRef, useTemplateRef, watch } from 'vue';

import { useAppOn } from '../../../../base/frontend/lib/use-app-on';
import { useLocale, useT } from '../composables/useT';
import { catalogLine, catalogOption } from '../lib/catalog';
import type { Money } from '../lib/format';
import type { SheetReads } from '../lib/sheetReads';
import type { CatalogItemOut } from '../../../../frontend/generated/operation-types/invoice';
import type { NewLine } from './lines';

const props = defineProps<{ money: Money; read: SheetReads['catalog'] }>();
const emit = defineEmits<{ pick: [line: NewLine] }>();

const t = useT();
const locale = useLocale();
const client = useLiveClient();
const products = useAppOn('inventory', 'inventory.view_product');
const services = useAppOn('service', 'service.view_service');
const sources = shallowRef<CatalogItemOut['source'][] | null>(null);
const offered = computed(() => (products.value || services.value) && sources.value?.length !== 0);
const open = shallowRef(false);
const chosen = shallowRef<ComboOption | null>(null);
const refusal = shallowRef<string>();
const field = useTemplateRef<HTMLElement>('field');
const label = computed(() => t('invoice.sheet.catalog.add'));
let found = new Map<string, CatalogItemOut>();

watch(
  () => products.value || services.value,
  async (on) => {
    if (!on) return;
    try {
      sources.value = (await client.api.call(props.read, { limit: 1 })).sources;
    } catch {
      sources.value = null;
    }
  },
  { immediate: true },
);

async function search(query: string): Promise<ComboOption[]> {
  const text = query.trim();
  refusal.value = undefined;
  const answer = await client.api.call(props.read, text ? { search: text } : {});
  found = new Map(answer.rows.map((row) => [row.id, row]));
  const kinds = { product: t('invoice.sheet.catalog.product'), service: t('invoice.sheet.catalog.service') };
  const words = { locale: locale.value, money: props.money, kinds, noRule: t('invoice.sheet.catalog.noRule') };
  return answer.rows.map((row) => catalogOption(row, words));
}

/** The one chosen goes to the table, or the field says why it cannot; the field shows it for one render and is empty again for the next. */
async function take(option: ComboOption | null): Promise<void> {
  const item = option && found.get(option.id);
  if (!item) return;
  const line = catalogLine(item, locale.value, props.money);
  if (line) emit('pick', line);
  else refusal.value = item.no_tax_rule;
  chosen.value = option;
  await nextTick();
  chosen.value = null;
}

/** Opened, the field takes the focus and shows the first of the catalog. */
async function toggle(): Promise<void> {
  open.value = !open.value;
  if (!open.value) return;
  await nextTick();
  const input = field.value?.querySelector<HTMLElement & { setFocus?: () => Promise<void> }>('ion-input');
  await input?.setFocus?.();
  input?.click();
}
</script>

<template>
  <ion-button
    v-if="offered"
    v-native-aria="{ 'aria-expanded': open ? 'true' : 'false' }"
    fill="clear"
    :aria-label="label"
    :title="label"
    data-testid="sheet-add-catalog"
    @click="toggle"
  >
    <HubIcon
      slot="icon-only"
      name="ion:search-outline"
    />
  </ion-button>
  <div
    v-if="offered && open"
    ref="field"
    class="sheet-catalog"
  >
    <Combo
      :model-value="chosen"
      :search="search"
      :label="t('invoice.sheet.catalog.field')"
      :placeholder="t('invoice.sheet.catalog.placeholder')"
      :error-text="refusal"
      :clearable="false"
      testid="sheet-catalog"
      @update:model-value="take"
    />
  </div>
</template>
