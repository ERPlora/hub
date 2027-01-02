<script setup lang="ts">
// «New ticket» (WORKBOOK «Pantallas · Comandas»; KITCHEN-F23): Type (it starts at the settings' default),
// Destination and Notes (optional) and its dishes — a product of the catalogue (searched as the person
// types) or the dish written by hand, its quantity and a note — with «Add dish» and «Remove dish».
// «Create ticket» only with a dish; each dish goes to its station on the server. A refusal shows here, each
// reason under its field (hub#833). When its answer is lost, the dialog says so, and creating again is the same
// attempt, which sends nothing to the kitchen twice.
import { Combo, type ComboOption, DecimalInput, FormModal, missingOf, serverDecimal } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonInput, IonSelect, IonSelectOption, IonTextarea } from '@ionic/vue';
import { ref, watch } from 'vue';

import { useAttemptedWrite } from '../../../../base/frontend/lib/attempted-write';
import { withoutRow, withRow } from '../../../../base/frontend/lib/form-rows';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';

import { useT } from '../composables/useT';
import { searchProducts } from '../lib/pickers';
import type { ManualItemIn, TicketOut } from '../../../../frontend/generated/operation-types/kitchen';

const props = withDefaults(defineProps<{ defaultType?: TicketOut['order_type'] }>(), { defaultType: 'dine_in' });

const open = defineModel<boolean>('open', { default: false });

const canDismiss = useUnsavedFormOnOpen('kitchen-ticket-form', () => ({ type: type.value, label: label.value, notes: notes.value, dishes: dishes.value.map(({ product, name, quantity, notes }) => ({ product, name, quantity, notes })) }), open);
const emit = defineEmits<{ saved: [ticket: TicketOut] }>();

const TYPES: readonly TicketOut['order_type'][] = ['dine_in', 'takeaway', 'delivery'];

interface Dish {
  key: number;
  product: ComboOption | null;
  name: string;
  quantity: string;
  notes: string;
}

const t = useT();
const client = useLiveClient();
const findProducts = searchProducts(client);
const command = useAttemptedWrite('kitchen.ticket.create', 'kitchen-ticket', () => t('kitchen.form.unknown'));

let next = 0;
const dish = (): Dish => ({ key: next++, product: null, name: '', quantity: '1', notes: '' });
const type = ref<TicketOut['order_type']>(props.defaultType);
const label = ref('');
const notes = ref('');
const dishes = ref<Dish[]>([dish()]);
/** The dishes of the last try, in the order sent: the server names one by its place there
 *  (`items.0.quantity`), not by its row, because an empty row is not sent and rows come and go. */
const sent = ref<number[]>([]);

watch(
  open,
  (isOpen) => {
    if (!isOpen) return;
    type.value = props.defaultType;
    label.value = '';
    notes.value = '';
    dishes.value = [dish()];
    command.start();
  },
  { immediate: true },
);

const named = (entry: Dish) => entry.product !== null || entry.name.trim() !== '';
const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));

/** How a field takes its refusal: the message under it, red while it has one, and the name by which
 *  FormModal tells that it was corrected, though another dish was refused with the same words. */
function refused(fieldErrors: Readonly<Record<string, string>>, name: string | undefined) {
  const errorText = name ? fieldErrors[name] : undefined;
  return { name, errorText, class: { 'ion-invalid': !!errorText, 'ion-touched': !!errorText } };
}

/** A field of a dish as the server names it, if that dish was in the last try. */
function dishField(entry: Dish, field: string): string | undefined {
  const place = sent.value.indexOf(entry.key);
  return place < 0 ? undefined : `items.${place}.${field}`;
}

function update(index: number, change: Partial<Dish>): void {
  dishes.value = dishes.value.map((entry, i) => (i === index ? { ...entry, ...change } : entry));
}

function remove(index: number, event: Event): void {
  dishes.value = withoutRow(dishes.value, index);
  if (!dishes.value.length) dishes.value = [dish()];
  // No field heard it, and its marks may be the ones the notice points at: the form hears a native `input`, as from a Combo.
  event.target?.dispatchEvent(new Event('input', { bubbles: true }));
}

function item(entry: Dish): ManualItemIn {
  const what = entry.product ? { product_id: entry.product.id } : { name: entry.name.trim() };
  return { ...what, quantity: serverDecimal(entry.quantity) ?? '1', notes: entry.notes.trim() };
}

async function save(): Promise<void> {
  const sending = dishes.value.filter(named);
  sent.value = sending.map((entry) => entry.key);
  let saved: TicketOut;
  try {
    saved = await command.run({
      order_type: type.value,
      label: label.value.trim(),
      notes: notes.value.trim(),
      items: sending.map(item),
    });
  } catch {
    return; // The dialog paints the error; what was typed stays.
  }
  emit('saved', saved);
  open.value = false;
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="kitchen-ticket-form"
    size="md"
    :title="t('kitchen.form.title')"
    :submit-label="t('kitchen.form.submit')"
    :pending="command.pending.value"
    :error="command.error.value"
    :missing="missingOf({ items: dishes.some(named) }, { items: t('kitchen.form.dishesMissing') })"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div
        class="kitchen-ticket-form"
      >
        <ion-select
          data-testid="kitchen-ticket-form-type"
          :value="type"
          :label="t('kitchen.form.type')"
          label-placement="floating"
          fill="outline"
          mode="md"
          interface="popover"
          v-bind="refused(fieldErrors, 'order_type')"
          @ion-change="type = $event.detail.value"
        >
          <ion-select-option
            v-for="value in TYPES"
            :key="value"
            :value="value"
          >
            {{ t(`kitchen.orderType.${value}`) }}
          </ion-select-option>
        </ion-select>
        <ion-input
          data-testid="kitchen-ticket-form-label"
          :value="label"
          :label="t('kitchen.form.label')"
          :placeholder="t('kitchen.form.labelPlaceholder')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="120"
          v-bind="refused(fieldErrors, 'label')"
          @ion-input="label = text($event.detail.value)"
        />
        <ion-textarea
          data-testid="kitchen-ticket-form-notes"
          :value="notes"
          :label="t('kitchen.form.notes')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="2000"
          :auto-grow="true"
          v-bind="refused(fieldErrors, 'notes')"
          @ion-input="notes = text($event.detail.value)"
        />
        <h3 class="kitchen-ticket-form__title">
          {{ t('kitchen.form.dishes') }}
        </h3>
        <div
          v-for="(entry, index) in dishes"
          :key="entry.key"
          class="kitchen-ticket-form__dish"
          :data-testid="`kitchen-ticket-form-dish-${index}`"
        >
          <Combo
            :model-value="entry.product"
            :testid="`kitchen-ticket-form-dish-${index}-product`"
            :name="dishField(entry, 'product_id')"
            :search="findProducts"
            :label="t('kitchen.form.product')"
            :error-text="refused(fieldErrors, dishField(entry, 'product_id')).errorText"
            clearable
            @update:model-value="update(index, { product: $event })"
          />
          <ion-input
            v-if="!entry.product"
            :data-testid="`kitchen-ticket-form-dish-${index}-name`"
            :value="entry.name"
            :label="t('kitchen.form.name')"
            label-placement="floating"
            fill="outline"
            mode="md"
            :maxlength="200"
            v-bind="refused(fieldErrors, dishField(entry, 'name'))"
            @ion-input="update(index, { name: text($event.detail.value) })"
          />
          <div class="kitchen-ticket-form__row">
            <DecimalInput
              class="kitchen-ticket-form__quantity"
              :testid="`kitchen-ticket-form-dish-${index}-quantity`"
              :model-value="entry.quantity"
              :label="t('kitchen.form.quantity')"
              v-bind="refused(fieldErrors, dishField(entry, 'quantity'))"
              @update:model-value="update(index, { quantity: $event })"
            />
            <ion-input
              class="kitchen-ticket-form__note"
              :data-testid="`kitchen-ticket-form-dish-${index}-notes`"
              :value="entry.notes"
              :label="t('kitchen.form.note')"
              label-placement="floating"
              fill="outline"
              mode="md"
              :maxlength="255"
              v-bind="refused(fieldErrors, dishField(entry, 'notes'))"
              @ion-input="update(index, { notes: text($event.detail.value) })"
            />
            <ion-button
              class="kitchen-ticket-form__remove"
              fill="clear"
              color="medium"
              :data-testid="`kitchen-ticket-form-dish-${index}-remove`"
              :aria-label="t('kitchen.form.removeDish')"
              :title="t('kitchen.form.removeDish')"
              @click="remove(index, $event)"
            >
              <HubIcon
                slot="icon-only"
                name="ion:trash-outline"
              />
            </ion-button>
          </div>
        </div>
        <ion-button
          fill="outline"
          class="kitchen-ticket-form__add"
          data-testid="kitchen-ticket-form-add-dish"
          :aria-label="t('kitchen.form.addDish')"
          :title="t('kitchen.form.addDish')"
          @click="dishes = withRow(dishes, dish())"
        >
          <HubIcon
            slot="icon-only"
            name="ion:add-outline"
          />
        </ion-button>
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.kitchen-ticket-form {
  display: grid;
  gap: 12px;
  /* Measured by its own width: «Interface size» zooms the page, which a rule by the screen's width does not see. */
  container-type: inline-size;
}
.kitchen-ticket-form__title {
  margin: 4px 0 0;
  font-size: 1rem;
}
.kitchen-ticket-form__dish {
  display: grid;
  gap: 8px;
  padding: 10px;
  border: 1px solid var(--ion-border-color, #e7e2d6);
  border-radius: 10px;
}
.kitchen-ticket-form__row {
  display: grid;
  grid-template-columns: 7rem 1fr auto;
  grid-template-areas: 'quantity note remove';
  gap: 8px;
  /* A field's message grows it downwards: the row stays level at the top (hub#833). */
  align-items: start;
}
.kitchen-ticket-form__quantity {
  grid-area: quantity;
}
.kitchen-ticket-form__note {
  grid-area: note;
}
.kitchen-ticket-form__remove {
  grid-area: remove;
  margin-top: 8px;
}
/* On a phone the note takes a line of its own under the quantity: beside it, its label was cut. */
@media (max-width: 575px) {
  .kitchen-ticket-form__row {
    grid-template-areas: 'quantity . remove' 'note note note';
  }
}
/* Narrower than on the narrowest phone, the dish's product would keep its name under 10 rem: the card's sides give it room. */
@container (width < 17.5rem) {
  .kitchen-ticket-form__dish {
    padding-inline: 6px;
  }
}
/* Its «+» alone, at the start of the form's grid rather than stretched across it. */
.kitchen-ticket-form__add {
  justify-self: start;
}
</style>
