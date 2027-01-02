<script setup lang="ts">
// The menu a customer reads on their phone after scanning their table's QR (ONLINE_ORDER-F03) and orders from
// (ONLINE_ORDER-F04): the business and the table with its zone above it, the orders sent from this phone with their
// status (ONLINE_ORDER-F06), the set menus and then each category with its dishes. A pending order of the table can be
// cancelled, and what it had goes back to the order to change it and send it again (ONLINE_ORDER-F19). Opening a dish reads its options;
// opening a set menu shows its courses; either is added to the order, which the page's footer opens and sends. Its
// calls go through base's public door, with the table's code in their body. Outside the opening hours, when the business
// takes orders only within them, the menu still shows but the order is not sent (ONLINE_ORDER-F07). Without a table's
// code it is the page to order ahead (ONLINE_ORDER-F09, ONLINE_ORDER-F14): what the business offers, pickup, delivery or
// both, instead of the table, and the order asks who orders, how and when. While the business offers neither
// (ONLINE_ORDER-F12, ONLINE_ORDER-F13), that page says so under the business's name, with no menu; the orders this
// phone already sent still show. A way turned off while ordering leaves the page offering the other one. Once something
// picked turns out to be gone, the menu is read again, so that it stops offering it. While the business's prices do not
// carry the VAT, the order's total is the server's (useOrderQuote). The order goes with the total it shows: a price that
// changed while ordering is refused, and the page reads the menu again and the server values the order from then on,
// again at each refusal. An order whose answer is lost on its way says it could not be confirmed: sending it again is the
// same attempt, which the server answers with the order the first one saved.
import { EmptyState, type FormModalError, formatMoney, InlineFeedback, type Money } from '@erplora/ui/components';
import { type ApiClient, ApiError } from '@erplora/ui/sdk';
import { AppPage } from '@erplora/ui/shell';
import { IonButton, IonCol, IonGrid, IonList, IonListHeader, IonRow, IonSpinner, IonText, IonToolbar } from '@ionic/vue';
import { computed, onMounted, ref, watch } from 'vue';

import { shownChanged } from '../../../../base/frontend/lib/as-shown';
import { attemptAt } from '../../../../base/frontend/lib/attempt';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useProductGroups } from '../../../sale/frontend/composables/pos/useDishGroups';
import { useOrderCancel } from '../composables/useOrderCancel';
import { useOrderQuote } from '../composables/useOrderQuote';
import { useSentOrders } from '../composables/useSentOrders';
import { type AheadDetails, aheadBlock, aheadWays, NO_DETAILS, turnedOffBy, type Way } from '../lib/ahead';
import { addLine, basketCount, type BasketLine, basketTotal, PORTION, setQuantity, toSend } from '../lib/basket';
import { refusedLine } from '../lib/refused-line';
import type { MenuComboOut, MenuItemOut, PublicMenuOut } from '../../../../frontend/generated/operation-types/online_order';
import BasketSheet from './BasketSheet.vue';
import type { PickGroup } from './ChoicePicker.vue';
import DishSheet, { type Added, type OpenedDish } from './DishSheet.vue';
import MenuDish from './MenuDish.vue';
import SentOrders from './SentOrders.vue';

const props = defineProps<{ api: ApiClient; money: Money | undefined; timeZone: string | undefined; code?: string }>();
/** Where the page's calls say they come from: the table's code, or nothing for pickup. */
const where = props.code ? { code: props.code } : {};
const { t, locale } = useBaseI18n();

const menu = ref<PublicMenuOut | null>(null);
const loading = ref(true);
const failure = ref<ApiError | null>(null);
const { orders: sentOrders, notActive: codeGone, reconnecting, track, cancel } = useSentOrders(props.api, props.code);
const cancelling = useOrderCancel(cancel, restore);
const notActive = computed(() => failure.value?.code === 'online_order.qr_not_active' || codeGone.value);
const isEmpty = computed(() => !!menu.value && !menu.value.groups.length && !menu.value.combos.length);
/** The send was refused because the hours ended while ordering. */
const closedNow = ref(false);
const closed = computed(() => menu.value?.ordering_open === false || closedNow.value);
/** The ways to order ahead the business turned off while the customer was ordering. */
const turnedOff = ref<Way[]>([]);
/** The ways the page offered when it loaded. */
const offered = computed<Way[]>(() => (props.code || !menu.value ? [] : aheadWays(menu.value, [])));
const ways = computed<Way[]>(() => (props.code || !menu.value ? [] : aheadWays(menu.value, turnedOff.value)));
const nothingOffered = computed(() => !props.code && !!menu.value && !ways.value.length);
const onlyDelivered = computed(() => offered.value.length === 1 && offered.value[0] === 'delivery');
/** A page that only delivered says delivery is off; any other, that pickup is. */
const offHeading = computed(() => (onlyDelivered.value ? 'online_order.menu.deliveryOff' : 'online_order.menu.pickupOff'));
/** With every way turned off while ordering, the page still names the ones it offered. */
const aheadTitle = computed(() => {
  const named = ways.value.length ? ways.value : offered.value;
  if (named.length > 1) return 'online_order.ahead.both';
  return named[0] === 'delivery' ? 'online_order.delivery.title' : 'online_order.pickup.title';
});

const readMenu = () => props.api.call('online_order.public.menu', { ...where });

async function load(): Promise<void> {
  loading.value = true;
  failure.value = null;
  closedNow.value = false;
  turnedOff.value = [];
  try {
    menu.value = await readMenu();
  } catch (error) {
    menu.value = null;
    failure.value = error instanceof ApiError ? error : new ApiError(0, 'client_error', String(error));
  } finally {
    loading.value = false;
  }
}

/** The menu as it is now, under whatever is open over it. */
async function refreshMenu(): Promise<void> {
  try {
    menu.value = await readMenu();
  } catch {
    // The customer keeps the menu they were reading, and was already told what is gone from it.
  }
}

const sheetOpen = ref(false);
const opened = ref<OpenedDish>({ name: '', description: '', price: 0, image_url: '', allergens: [], ...PORTION });
const groups = ref<PickGroup[]>([]);
/** What the open sheet adds: a dish or a set menu, by its id. */
let adding: Pick<BasketLine, 'kind' | 'ref'> = { kind: 'dish', ref: '' };
const optionsLoading = ref(false);
const optionsFailed = ref(false);
const dishGone = ref(false);
let openedDish = '';
/** The options of the dishes picked in the set menu open, read by their product as the customer picks them. */
const dishGroups = useProductGroups<PickGroup>((productId) =>
  props.api.call('online_order.public.options', { ...where, product_id: productId }),
);
const menuOpen = ref(false);

async function loadOptions(): Promise<void> {
  const dish = openedDish;
  optionsLoading.value = true;
  optionsFailed.value = false;
  dishGone.value = false;
  try {
    const read = await props.api.call('online_order.public.options', { ...where, product_id: dish });
    if (dish !== openedDish) return;
    groups.value = read.groups;
  } catch (error) {
    if (dish !== openedDish) return;
    dishGone.value = error instanceof ApiError && error.code === 'online_order.not_on_menu';
    optionsFailed.value = !dishGone.value;
    if (dishGone.value) void refreshMenu();
  } finally {
    if (dish === openedDish) optionsLoading.value = false;
  }
}

function openDish(dish: MenuItemOut): void {
  opened.value = dish;
  groups.value = [];
  openedDish = dish.id;
  menuOpen.value = false;
  adding = { kind: 'dish', ref: dish.id };
  sheetOpen.value = true;
  void loadOptions();
}

function openCombo(combo: MenuComboOut): void {
  opened.value = { ...combo, description: '', allergens: [], ...PORTION };
  groups.value = combo.courses.map((course) => ({ ...course, options: course.choices }));
  openedDish = '';
  menuOpen.value = true;
  dishGroups.reset();
  adding = { kind: 'menu', ref: combo.id };
  optionsLoading.value = false;
  optionsFailed.value = false;
  dishGone.value = false;
  sheetOpen.value = true;
}

function courses(combo: MenuComboOut): string {
  return combo.courses.map((course) => course.name).join(' · ');
}

const lines = ref<BasketLine[]>([]);
/** Who orders ahead, how and when: only without a table's code. */
const ahead = ref<AheadDetails | null>(props.code ? null : { ...NO_DETAILS });
watch(ways, (offered) => {
  if (ahead.value && offered.length && !offered.includes(ahead.value.way)) ahead.value = { ...ahead.value, way: offered[0] };
});
const basketOpen = ref(false);
const sending = ref(false);
const sendError = ref<FormModalError | null>(null);
const attempt = attemptAt('order');
/** The order just sent, by its id, until the customer starts another. */
const justSent = ref<string | null>(null);
const saysSent = computed(() => {
  const status = sentOrders.value.find((order) => order.id === justSent.value)?.status;
  return justSent.value !== null && status !== 'rejected' && status !== 'cancelled';
});
const units = computed(() => basketCount(lines.value));
/** A price changed while ordering: the order's prices may be older than the menu's. */
const repriced = ref(false);
const { figures, again: quoteAgain } = useOrderQuote(props.api, {
  where,
  lines,
  postalCode: computed(() => (ahead.value?.way === 'delivery' ? ahead.value.postal_code : undefined)),
  active: computed(() => !!menu.value?.quoted_total || repriced.value),
});
const total = computed(() => {
  const cents = figures.value ? figures.value.total : basketTotal(lines.value);
  return cents === null ? '…' : formatMoney(cents, locale.value, props.money);
});

function add(added: Added): void {
  const { name, price, unit, price_ratio: ratio } = opened.value;
  justSent.value = null;
  lines.value = addLine(lines.value, { ...adding, name, price, unit, ratio, ...added });
  sheetOpen.value = false;
}

/** What a cancelled order had, back in the order and open, to change it and send it again. */
function restore(back: BasketLine[]): void {
  if (!back.length) return;
  lines.value = back.reduce(addLine, lines.value);
  basketOpen.value = true;
}

function changeQuantity(key: number, quantity: number): void {
  lines.value = setQuantity(lines.value, key, quantity);
}

/** Closed, the page says so instead of the order; a way turned off goes, and the order says why while the page still
 *  offers another one; what is refused of a line is said under it, and the menu is read again. */
function refuse(error: ApiError): void {
  const off = turnedOffBy(error.code);
  if (off) turnedOff.value = [...turnedOff.value, off];
  if (error.code === 'online_order.closed') closedNow.value = true;
  else if (!off || ways.value.length) {
    const ofALine = refusedLine(error, lines.value, (name) => t('online_order.order.optionGone', { name }));
    sendError.value = ofALine ?? error;
    if (shownChanged(error)) {
      repriced.value = true;
      quoteAgain();
    }
    if (ofALine || shownChanged(error)) void refreshMenu();
  }
}

async function send(shownTotal: number | null): Promise<void> {
  sending.value = true;
  sendError.value = null;
  try {
    const who = ahead.value ? aheadBlock(ahead.value) : {};
    const shown = shownTotal === null ? {} : { shown_total: shownTotal };
    const order = { ...where, lines: toSend(lines.value), ...who, ...shown, attempt_key: attempt.key() };
    const sent = await props.api.call('online_order.public.send', order);
    attempt.done();
    track(sent, lines.value);
    justSent.value = sent.id;
    lines.value = [];
    basketOpen.value = false;
  } catch (error) {
    if (error instanceof ApiError && !attempt.lost(error)) refuse(error);
    else sendError.value = { message: t('online_order.order.unconfirmed') };
  } finally {
    sending.value = false;
  }
}

onMounted(load);
</script>

<template>
  <AppPage
    :title="t('online_order.menu.title')"
    content-layout="detail"
  >
    <ion-grid>
      <ion-row class="ion-justify-content-center">
        <ion-col
          size="12"
          size-md="10"
          size-lg="8"
          size-xl="6"
        >
          <p
            v-if="loading"
            data-testid="oo-menu-loading"
            role="status"
          >
            <ion-spinner name="crescent" />
            {{ t('online_order.menu.loading') }}
          </p>
          <EmptyState
            v-else-if="notActive"
            icon="ion:qr-code-outline"
            :heading="t('online_order.menu.notActive')"
            :message="t('online_order.menu.notActiveMessage')"
            data-testid="oo-menu-not-active"
          />
          <InlineFeedback
            v-else-if="failure"
            tone="danger"
            role="alert"
            data-testid="oo-menu-error"
          >
            {{ t('online_order.menu.loadError') }}
            <template #actions>
              <ion-button
                fill="clear"
                data-testid="oo-menu-retry"
                @click="load"
              >
                {{ t('online_order.menu.retry') }}
              </ion-button>
            </template>
          </InlineFeedback>
          <template v-else-if="menu">
            <header>
              <h2
                v-if="menu.business_name"
                class="ion-no-margin"
                data-testid="oo-menu-business"
              >
                {{ menu.business_name }}
              </h2>
              <ion-text color="medium">
                <p
                  v-if="menu.table_number === null"
                  class="ion-no-margin"
                  data-testid="oo-menu-table"
                >
                  {{ t(aheadTitle) }}
                </p>
                <p
                  v-else
                  class="ion-no-margin"
                  data-testid="oo-menu-table"
                >
                  {{ t('online_order.sheet.table', { number: menu.table_number }) }}<template v-if="menu.zone_name">
                    · {{ menu.zone_name }}
                  </template>
                </p>
              </ion-text>
            </header>
            <slot
              name="check"
              :orders="sentOrders"
            />
            <EmptyState
              v-if="nothingOffered"
              icon="ion:storefront-outline"
              :heading="t(offHeading)"
              :message="t('online_order.menu.pickupOffMessage')"
              data-testid="oo-menu-pickup-off"
            />
            <InlineFeedback
              v-else-if="closed"
              tone="warning"
              class="ion-margin-vertical"
              data-testid="oo-menu-closed"
              :heading="t('online_order.menu.closed')"
            >
              {{ t('online_order.menu.closedMessage') }}
            </InlineFeedback>
            <!-- Whoever sends is down where the last dish was: it comes into view, with «Your orders» right below. -->
            <InlineFeedback
              v-if="saysSent"
              :key="justSent ?? ''"
              answers
              tone="success"
              class="ion-margin-vertical"
              data-testid="oo-order-sent"
            >
              {{ t('online_order.sent.done') }}
            </InlineFeedback>
            <SentOrders
              v-if="sentOrders.length"
              :orders="sentOrders"
              :money="money"
              :time-zone="timeZone"
              :reconnecting="reconnecting"
              :cancellable="!!code"
              :cancelling="cancelling.pending.value"
              :error="cancelling.failure.value"
              @cancel="cancelling.ask"
            />
            <template v-if="!nothingOffered">
              <EmptyState
                v-if="isEmpty"
                icon="ion:storefront-outline"
                :heading="t('online_order.menu.empty')"
                :message="t('online_order.menu.emptyMessage')"
                data-testid="oo-menu-empty"
              />
              <ion-list
                v-if="menu.combos.length"
                data-testid="oo-menu-group"
              >
                <ion-list-header>{{ t('online_order.menu.menus') }}</ion-list-header>
                <MenuDish
                  v-for="combo in menu.combos"
                  :key="combo.id"
                  :name="combo.name"
                  :detail="courses(combo)"
                  :price="combo.price"
                  :image-url="combo.image_url"
                  :allergens="[]"
                  :money="money"
                  :testid="`oo-menu-combo-${combo.id}`"
                  @open="openCombo(combo)"
                />
              </ion-list>
              <ion-list
                v-for="(group, index) in menu.groups"
                :key="`${index}-${group.name}`"
                data-testid="oo-menu-group"
              >
                <ion-list-header>{{ group.name || t('online_order.menu.moreDishes') }}</ion-list-header>
                <MenuDish
                  v-for="dish in group.items"
                  :key="dish.id"
                  :name="dish.name"
                  :detail="dish.description"
                  :price="dish.price"
                  :price-quantity="dish.price_quantity"
                  :pricing-unit="dish.pricing_unit"
                  :image-url="dish.image_url"
                  :allergens="dish.allergens"
                  :money="money"
                  :testid="`oo-menu-dish-${dish.id}`"
                  @open="openDish(dish)"
                />
              </ion-list>
              <DishSheet
                v-model:open="sheetOpen"
                :dish="opened"
                :groups="groups"
                :money="money"
                :loading="optionsLoading"
                :error="optionsFailed"
                :gone="dishGone"
                :dish-groups="menuOpen ? dishGroups.of : undefined"
                @retry="loadOptions"
                @add="add"
                @want="dishGroups.want"
                @retry-dish="dishGroups.retry"
              />
              <BasketSheet
                v-model:open="basketOpen"
                v-model:ahead="ahead"
                :ways="ways"
                :zones="menu.delivery_zones"
                :lines="lines"
                :money="money"
                :pending="sending"
                :error="sendError"
                :closed="closed"
                :figures="figures"
                @quantity="changeQuantity"
                @send="send"
              />
            </template>
          </template>
        </ion-col>
      </ion-row>
    </ion-grid>
    <template
      v-if="lines.length && !nothingOffered"
      #footer
    >
      <ion-toolbar>
        <ion-button
          expand="block"
          data-testid="oo-order-view"
          @click="basketOpen = true"
        >
          {{ t('online_order.order.view', { count: units, total }) }}
        </ion-button>
      </ion-toolbar>
    </template>
  </AppPage>
</template>
