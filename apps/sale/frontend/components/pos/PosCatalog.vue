<script setup lang="ts">
// The till's catalogue column (WORKBOOK «Vender»; SALE-F01 step 1, F07): the category strip with the magnifier and
// the ⋮ screen menu, the notices, and the grid. Everything comes from
// Inventory's own operations: the categories in the position the business gave them, the count of «All», and «All»'s
// articles in windows of 100 (one subscription each; «Load more» opens the next). While those are every article, a
// category filters them on the device; a bigger catalogue asks the category's own. The search asks the server too. The grid and the
// search show what is sold out in Inventory too, greyed (SALE-F07), and the counts count what the grid shows
// (INVENTORY-F27). A sellable tap goes up (`add`); a blocked or sold-out one says why, above the grid and in a toast,
// and adds nothing. That notice follows the refused product or service live and goes, with its toast, the moment the
// reason no longer holds (back on sale, or given its tax category), and on leaving the till. Inventory off: the grid
// explains it and the open price stays. With products hidden by the till settings, only the open price is offered. With
// the services of Services (SALE-F38, `showServices`), «All» shows them too, after the menus and before the articles,
// and counts them; «Services» follows «All» in the strip and shows only them (first, when products are hidden); a
// sellable service goes up (`service`), the search finds them too. With the menus of Menus (SALE-F12, `showCombos`),
// «All» shows them first in the grid; a tap goes up (`combo`). With VeriFactu on and readable (`fiscal`), its notice goes first when it refuses new sales now (SALE-F07).
import { InlineFeedback } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { HubIcon, dismissToast, toastWarning } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';
import { useRoute } from 'vue-router';

import type { SaleComboOut } from '../../../../../frontend/generated/operation-types/combo';
import type { CategoryOut } from '../../../../inventory/frontend/operations/categories';
import type { ProductOut } from '../../../../inventory/frontend/operations/products';
import type { ServiceOut, ServiceSaleOut } from '../../../../../frontend/generated/operation-types/service';
import { useLoadMoreList } from '../../composables/useLoadMoreList';
import { useTaxName } from '../../../../tax/frontend/composables/useTaxName';
import { useT } from '../../composables/useT';
import CatalogNotices from './CatalogNotices.vue';
import CategoryStrip from './CategoryStrip.vue';
import FiscalNotice from './FiscalNotice.vue';
import ComboTiles from './ComboTiles.vue';
import LiveFollower from './LiveFollower.vue';
import ProductGrid from './ProductGrid.vue';
import ProductSearch from './ProductSearch.vue';
import ScreenMenu from './ScreenMenu.vue';
import ServiceTiles from './ServiceTiles.vue';
import { SERVICES } from './till';

const props = withDefaults(
  defineProps<{
    /** The till settings' «Show products in the till». */
    showProducts: boolean;
    /** «Show services in the till», with Services on and readable (SALE-F38). */
    showServices?: boolean;
    /** Menus on and readable (SALE-F12). */
    showCombos?: boolean;
    /** VeriFactu on and readable (SALE-F07). */
    fiscal?: boolean;
  }>(),
  { showServices: false, showCombos: false, fiscal: false },
);
const emit = defineEmits<{
  add: [product: ProductOut];
  service: [service: ServiceSaleOut];
  combo: [combo: SaleComboOut];
  openPrice: [];
}>();

const t = useT();
const taxName = useTaxName();
const route = useRoute();

const categoryId = shallowRef('');
const servicesCount = shallowRef<number | undefined>(undefined);
const menusCount = shallowRef(0);
/** With products hidden, the services come first. */
watch(
  () => [props.showProducts, props.showServices],
  () => {
    if (props.showServices && !props.showProducts) categoryId.value = SERVICES;
    else if (!props.showServices && categoryId.value === SERVICES) categoryId.value = '';
  },
  { immediate: true },
);
const servicesMode = computed(() => props.showServices && categoryId.value === SERVICES);
const inAll = computed(() => categoryId.value === '');
/** «All» shows services or menus before the articles, so the grid is not empty without articles. */
const leadShown = computed(
  () => inAll.value && ((props.showServices && (servicesCount.value ?? 0) > 0) || (props.showCombos && menusCount.value > 0)),
);
/** The product grid's category: «All» while the services are on show. */
const productCategory = computed(() => (categoryId.value === SERVICES ? '' : categoryId.value));
const searching = shallowRef(false);

/** Why the till refused a product: the notice stays only while this still holds. */
type Refused = 'soldOut' | 'noTax';
/** The reason of the last refused tap and what was refused, to follow it live: a product and why, or a service (only
 *  ever refused for its missing tax category). */
interface TapNotice {
  text: string;
  product?: { id: string; reason: Refused };
  serviceId?: string;
}
const tapNotice = shallowRef<TapNotice | null>(null);
/** The toast of a refused tap, named so it goes with the notice once what it says stops being true. */
const TAP_TOAST = 'sale-pos-tap-notice';

const categories = useLoadMoreList<'inventory.category.list', CategoryOut>('inventory.category.list', () => ({ sort: 'order' }), 100);
const articlesCount = useLive('inventory.product.list', { is_active: true, include_sold_out: true, limit: 1, offset: 0 });
/** «All» counts what it shows: the articles and the services; unknown until both are known. */
const allCount = computed(() => {
  const articles = props.showProducts ? articlesCount.data.value?.total : 0;
  const services = props.showServices ? servicesCount.value : 0;
  return articles === undefined || services === undefined ? undefined : articles + services;
});
const ARTICLES = { is_active: true, include_sold_out: true, sort: 'name' } as const;
/** «All»'s articles. While they are every article, a category filters them on the device: a query of its own would
 *  reopen the tab's live stream (the server runs every query of the screen again) and paint the grid again. */
const everything = useLoadMoreList<'inventory.product.list', ProductOut>('inventory.product.list', () => ARTICLES, 100);
const onDevice = computed(() => everything.total.value !== undefined && !everything.hasMore.value);
/** The category that asks its own articles: one of a catalogue bigger than the windows open. Otherwise its query is
 *  «All»'s, which shares that subscription. */
const asked = computed(() => (onDevice.value ? '' : productCategory.value));
const ofCategory = useLoadMoreList<'inventory.product.list', ProductOut>(
  'inventory.product.list',
  () => ({ ...ARTICLES, ...(asked.value ? { category_id: asked.value } : {}) }),
  100,
);
const products = computed(() => (asked.value ? ofCategory : everything));

const shown = computed(() => (props.showProducts ? products.value.rows.value : []));
const inactive = computed(() => products.value.error.value?.code === 'app_inactive');
const failure = computed(() => {
  const error = products.value.error.value;
  if (!props.showProducts || !error || inactive.value) return null;
  return error.code === 'permission_denied' ? t('sale.live.noPermission') : t('sale.pos.catalogLoadFailed');
});
const emptyText = computed(() => {
  if (!props.showProducts) return undefined;
  if (inactive.value) return t('sale.pos.catalogAppInactive', { app: t('sale.pos.appInventory') });
  return failure.value ?? undefined;
});

/** A tap on something the till cannot sell now: the reason above the grid and in a toast; nothing is added. */
function refuse(text: string, refused: Pick<TapNotice, 'product' | 'serviceId'>): void {
  tapNotice.value = { text, ...refused };
  toastWarning(text, { id: TAP_TOAST });
}

/** The reason of a tap on something without VAT. */
function noTax(): string {
  return t('sale.pos.notSellableNoTaxCategory', { tax: taxName.value });
}

function pick(product: ProductOut): void {
  searching.value = false;
  if (product.is_sold_out) return refuse(t('sale.pos.soldOut', { name: product.name }), { product: { id: product.id, reason: 'soldOut' } });
  if (product.needs_tax_setup) return refuse(noTax(), { product: { id: product.id, reason: 'noTax' } });
  tapNotice.value = null;
  emit('add', product);
}

function pickService(service: ServiceSaleOut): void {
  searching.value = false;
  if (service.needs_tax_setup) return refuse(noTax(), { serviceId: service.id });
  tapNotice.value = null;
  emit('service', service);
}

/** The reason of the refused tap is gone: so are the notice and its toast. */
function dropTapNotice(): void {
  tapNotice.value = null;
  dismissToast(TAP_TOAST);
}

/** The refused product as Inventory has it now (its follower is the notice's own: `:key`, and Vue drops what an
 *  unmounted one emits). */
function settle(product: ProductOut): void {
  const refused = tapNotice.value?.product;
  if (!refused) return;
  const holds = refused.reason === 'soldOut' ? product.is_sold_out : product.needs_tax_setup;
  if (!holds) dropTapNotice();
}

/** The refused service as Services has it now (its follower is the notice's own, like the product's). */
function settleService(service: ServiceOut): void {
  if (!service.needs_tax_setup) dropTapNotice();
}

/** Ionic keeps the till mounted under another screen: leaving it drops the notice, which belongs to that moment. */
watch(
  () => route.path,
  () => {
    tapNotice.value = null;
  },
);
</script>

<template>
  <section class="pos-catalog">
    <div class="pos-catalog__bar">
      <template v-if="showProducts || showServices">
        <CategoryStrip
          v-model="categoryId"
          :categories="showProducts ? categories.rows.value : []"
          :all-count="allCount"
          :has-more="showProducts && categories.hasMore.value"
          :with-services="showServices"
          :services-count="servicesCount"
          @load-more="categories.loadMore()"
        />
        <ion-button
          v-if="showProducts"
          fill="outline"
          class="pos-catalog__search"
          data-testid="pos-search-trigger"
          :aria-label="$t('sale.pos.search')"
          :title="$t('sale.pos.search')"
          :aria-pressed="searching ? 'true' : 'false'"
          @click="searching = !searching"
        >
          <HubIcon
            slot="icon-only"
            name="ion:search-outline"
          />
        </ion-button>
      </template>
      <span
        v-else
        class="pos-catalog__spacer"
      />
      <ScreenMenu />
    </div>
    <ProductSearch
      v-if="searching"
      :with-services="showServices"
      @pick="pick"
      @pick-service="pickService"
      @close="searching = false"
    />
    <FiscalNotice v-if="fiscal" />
    <CatalogNotices :tap-notice="tapNotice?.text ?? null" />
    <LiveFollower
      v-if="tapNotice?.product"
      :id="tapNotice.product.id"
      :key="tapNotice.product.id"
      op="inventory.product.get"
      @answer="settle"
    />
    <LiveFollower
      v-if="tapNotice?.serviceId"
      :id="tapNotice.serviceId"
      :key="tapNotice.serviceId"
      op="service.service.get"
      @answer="settleService"
    />
    <InlineFeedback
      v-if="failure && !servicesMode"
      tone="danger"
      data-testid="pos-catalog-error"
    >
      {{ failure }}
      <template #actions>
        <ion-button
          size="small"
          fill="outline"
          data-testid="pos-catalog-retry"
          @click="products.refresh()"
        >
          {{ $t('sale.live.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <!-- One grid for every chip: what another chip shows stays mounted, hidden, and is never painted again. -->
    <ProductGrid
      :products="shown"
      :category="productCategory"
      :lead-only="servicesMode"
      :loading="showProducts && products.pending.value"
      :has-more="showProducts && products.hasMore.value"
      :empty-text="emptyText"
      :has-lead="leadShown"
      @pick="pick"
      @open-price="emit('openPrice')"
      @load-more="products.loadMore()"
    >
      <template #lead>
        <div
          v-if="showCombos"
          v-show="inAll"
          class="pos-catalog__lead"
        >
          <ComboTiles
            @pick="emit('combo', $event)"
            @total="menusCount = $event"
          />
        </div>
        <div
          v-if="showServices"
          v-show="inAll || servicesMode"
          class="pos-catalog__lead"
        >
          <ServiceTiles
            :alone="servicesMode"
            @pick="pickService"
            @total="servicesCount = $event"
          />
        </div>
      </template>
    </ProductGrid>
    <slot />
  </section>
</template>

<style scoped>
.pos-catalog {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  padding: 0.72rem;
}
.pos-catalog__bar {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.68rem;
}
.pos-catalog__spacer {
  flex: 1;
}
/* Its tiles are the grid's own: the wrapper only hides them while another chip is in use. */
.pos-catalog__lead {
  display: contents;
}
.pos-catalog__search {
  flex: none;
  width: 3rem;
  height: 3.65rem;
  margin: 0;
  font-size: 1.25rem;
  --color: var(--ion-color-primary);
  --background: var(--ion-card-background);
  --border-radius: 12px;
}
.pos-catalog__search[aria-pressed='true'] {
  --border-color: var(--ion-color-primary);
  --background: var(--ep-primary-tint);
}
@media (max-width: 820px) {
  .pos-catalog {
    padding: 0.58rem;
  }
}
@media (max-width: 340px) {
  .pos-catalog {
    padding: 0.45rem;
  }
}
</style>
