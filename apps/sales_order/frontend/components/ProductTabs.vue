<script setup lang="ts">
// What the customer can order (SALES_ORDER-F02, F03): «Usual» (what they have ordered, with «Repeat the last order»),
// «Catalog» (by category) and the magnifier (a search over everything), each a list of products with their boxes.
import { EmptyState, InlineFeedback, syncSearchbarInputName } from '@erplora/ui/components';
import { toastSuccess, vNativeAria } from '@erplora/ui/shell';
import { IonButton, IonIcon, IonLabel, IonSearchbar, IonSegment, IonSegmentButton, IonSkeletonText } from '@ionic/vue';
import { computed, ref, useTemplateRef, watch } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import type { OrderDraft } from '../composables/useOrderDraft';
import type { CatalogQuery, Products } from '../composables/useProducts';
import ProductRows from './ProductRows.vue';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';

const props = defineProps<{ products: Products; draft: OrderDraft }>();

const { t, locale } = useBaseI18n();
const zone = useBusinessZone();
const tab = ref<'usual' | 'catalog' | 'search'>('usual');
const category = ref('');
const search = ref('');
const bar = useTemplateRef<{ $el: Element }>('bar');
const searchHint = () => t('sales_order.products.search');

// Ionic names the input of a searchbar «search text», in English, whatever its hint says.
watch([bar, searchHint], ([searchbar]) => syncSearchbarInputName(searchbar?.$el.parentElement, searchHint), {
  flush: 'post',
});

const usual = computed(() => props.products.usual.value);
const catalog = computed(() => props.products.catalog.value);
const last = computed(() => usual.value?.last_order ?? null);
const day = (iso: string) => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short', timeZone: zone.value }).format(new Date(iso));

function repeat(): void {
  const order = last.value;
  if (!order || !usual.value) return;
  props.draft.repeat(order.lines, usual.value.rows);
  toastSuccess(t('sales_order.products.repeated', { date: day(order.created_at) }));
}

/** What each list shows: «Catalog» its category («All», everything), the magnifier what was typed in it. */
function queryOf(list: 'catalog' | 'search'): CatalogQuery {
  if (list === 'catalog') return category.value ? { category: category.value } : {};
  const text = search.value.trim();
  return text ? { search: text } : {};
}

const sameQuery = (one: CatalogQuery, other: CatalogQuery) =>
  (one.category ?? '') === (other.category ?? '') && (one.search ?? '') === (other.search ?? '');

/** Both lists share the products read: the one shown is read again when the other one left them. */
function chooseTab(value: unknown): void {
  tab.value = value === 'catalog' || value === 'search' ? value : 'usual';
  if (tab.value === 'usual') return;
  const wanted = queryOf(tab.value);
  if (!sameQuery(wanted, props.products.query.value)) void props.products.find(wanted);
}

function chooseCategory(id: string): void {
  category.value = id;
  void props.products.find(queryOf('catalog'));
}

function find(text: unknown): void {
  search.value = typeof text === 'string' ? text : '';
  void props.products.find(queryOf('search'));
}

function clearSearch(): void {
  find('');
}
</script>

<template>
  <div class="product-tabs">
    <ion-segment
      data-testid="sales-order-products-tabs"
      :value="tab"
      :aria-label="$t('sales_order.products.label')"
      @ion-change="chooseTab($event.detail.value)"
    >
      <ion-segment-button value="usual">
        <ion-label>{{ $t('sales_order.products.usual') }}</ion-label>
      </ion-segment-button>
      <ion-segment-button value="catalog">
        <ion-label>{{ $t('sales_order.products.catalog') }}</ion-label>
      </ion-segment-button>
      <ion-segment-button
        v-native-aria="{ 'aria-label': $t('sales_order.products.searchAll') }"
        value="search"
        :title="$t('sales_order.products.searchAll')"
      >
        <ion-icon
          name="search-outline"
          aria-hidden="true"
        />
      </ion-segment-button>
    </ion-segment>

    <InlineFeedback
      v-if="products.status.value === 'error'"
      tone="danger"
      :heading="$t('sales_order.products.loadError')"
    >
      {{ products.error.value?.message }}
      <template #actions>
        <ion-button
          data-testid="sales-order-products-retry"
          fill="outline"
          size="small"
          @click="products.retry()"
        >
          {{ $t('sales_order.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>

    <div
      v-else-if="products.status.value !== 'ready'"
      class="product-tabs__loading"
      aria-busy="true"
    >
      <ion-skeleton-text
        v-for="index in 6"
        :key="index"
        animated
        class="product-tabs__skeleton"
      />
    </div>

    <template v-else-if="tab === 'usual'">
      <EmptyState
        v-if="!usual?.rows.length"
        icon="time-outline"
        :heading="$t('sales_order.products.noUsual')"
      >
        <ion-button
          data-testid="sales-order-see-catalog"
          fill="outline"
          @click="chooseTab('catalog')"
        >
          {{ $t('sales_order.products.seeCatalog') }}
        </ion-button>
      </EmptyState>
      <template v-else>
        <div
          v-if="last"
          class="product-tabs__repeat"
        >
          <ion-button
            data-testid="sales-order-repeat"
            fill="outline"
            @click="repeat"
          >
            {{ $t('sales_order.products.repeat') }}
          </ion-button>
          <span
            data-testid="sales-order-repeat-meta"
            class="product-tabs__meta"
          >{{ $t('sales_order.products.repeatMeta', { date: day(last.created_at), count: last.lines.length }, last.lines.length) }}</span>
        </div>
        <ProductRows
          :rows="usual.rows"
          :draft="draft"
        />
      </template>
    </template>

    <template v-else>
      <div
        v-if="tab === 'catalog'"
        class="product-tabs__chips"
        role="group"
        :aria-label="$t('sales_order.products.categories')"
      >
        <ion-button
          v-for="option in [{ id: '', name: $t('sales_order.products.all') }, ...(catalog?.categories ?? [])]"
          :key="option.id"
          :data-testid="`sales-order-category-${option.id || 'all'}`"
          size="small"
          :fill="category === option.id ? 'solid' : 'outline'"
          :aria-pressed="category === option.id"
          @click="chooseCategory(option.id)"
        >
          {{ option.name }}
        </ion-button>
      </div>
      <ion-searchbar
        v-else
        ref="bar"
        data-testid="sales-order-product-search"
        :value="search"
        :debounce="300"
        :placeholder="searchHint()"
        @ion-input="find($event.detail.value)"
      />
      <EmptyState
        v-if="!catalog?.rows.length"
        icon="search-outline"
        :heading="tab === 'search' && search ? $t('sales_order.products.nothingFound', { query: search }) : $t('sales_order.products.empty')"
      >
        <ion-button
          v-if="tab === 'search' && search"
          fill="outline"
          @click="clearSearch"
        >
          {{ $t('sales_order.products.clearSearch') }}
        </ion-button>
      </EmptyState>
      <template v-else>
        <ProductRows
          :rows="catalog.rows"
          :draft="draft"
        />
        <ion-button
          v-if="products.hasMore.value"
          class="product-tabs__more"
          fill="clear"
          @click="products.more()"
        >
          {{ $t('sales_order.products.showMore') }}
        </ion-button>
      </template>
    </template>
  </div>
</template>

<style scoped>
.product-tabs {
  display: grid;
  gap: 8px;
  align-content: start;
}

.product-tabs__repeat {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  padding: 8px 12px;
}

.product-tabs__meta {
  font-size: 0.8125rem;
  color: var(--ep-text-muted, #5f6b7a);
}

.product-tabs__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 4px 8px;
}

.product-tabs__loading {
  display: grid;
  gap: 12px;
  padding: 12px;
}

.product-tabs__skeleton {
  height: 2.5rem;
  border-radius: var(--ep-radius-sm, 10px);
}

.product-tabs__more {
  justify-self: center;
}
</style>
