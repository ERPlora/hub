<script setup lang="ts">
// The sheet's table (INVOICE-F36): its rows in their order, each item with its amount and each section closed by its
// «Subtotal», as the paper prints them; «+ Item», «+ Section», «+ Note» and an item from the catalog (INVOICE-F47) add one
// at the end, and each row moves by its handle (a drag, or Space, the arrows and Space) or by its «⋮». The figures are the
// sheet's, computed while typing. The rows the assistant proposes wait at their place, as the paper prints them and out of
// the figures (INVOICE-F40), as does a change over a row already on the sheet, in the place of the row (INVOICE-F42).
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonReorderGroup } from '@ionic/vue';
import { computed } from 'vue';

import type { SheetProposals } from '../composables/useSheetProposals';
import { useSheetRows } from '../composables/useSheetRows';
import { useLocale, useT } from '../composables/useT';
import { formatMoney, type Money } from '../lib/format';
import { sheetFigures, type SheetFigures } from '../lib/sheetFigures';
import CatalogPicker from './CatalogPicker.vue';
import type { DraftLine } from './lines';
import SheetLineRow from './SheetLineRow.vue';
import SheetProposal from './SheetProposal.vue';

const props = withDefaults(
  defineProps<{
    figures: SheetFigures;
    money?: Money;
    /** The heading of the rate («VAT %»). */
    rateLabel: string;
    /** What a new item's rate starts with. */
    defaultRate: string;
    /** What cannot be sent, by `row-<uid>` and `lines`. */
    errors: Readonly<Record<string, string>>;
    readonly?: boolean;
    /** What the assistant proposes on the sheet, waiting for the person. */
    proposals?: SheetProposals | null;
  }>(),
  { money: undefined, readonly: false, proposals: null },
);

const lines = defineModel<DraftLine[]>('lines', { required: true });
const t = useT();
const locale = useLocale();
const rows = useSheetRows(lines, { t, defaultRate: () => props.defaultRate, waiting: () => props.proposals?.rows.value ?? [], edits: () => props.proposals?.edits.value ?? [] });
const { children, keyboard } = rows;
const last = computed(() => lines.value.length - 1);
const amount = (cents: number) => formatMoney(cents, locale.value, props.money);
/** What a row would amount to once its change is accepted, which the sheet does not count yet. */
const wouldBe = (line: DraftLine): number | undefined => sheetFigures([line], props.money).bases.get(line.uid);

function replace(line: DraftLine): void {
  lines.value = lines.value.map((kept) => (kept.uid === line.uid ? line : kept));
}

function onDrop(event: CustomEvent<{ from: number; to: number; complete: (data?: boolean) => void }>): void {
  rows.drop(event.detail.from, event.detail.to);
  event.detail.complete(false);
}

const ADDS = [
  { kind: 'item', icon: 'ion:add-outline' },
  { kind: 'section', icon: 'ion:list-outline' },
  { kind: 'note', icon: 'ion:create-outline' },
] as const;
</script>

<template>
  <div
    class="sheet-lines"
    :class="{ 'sheet-lines--edit': !readonly }"
    data-testid="sheet-lines"
  >
    <div
      class="sheet-row sheet-row--head"
      aria-hidden="true"
    >
      <span class="sheet-row__description">{{ $t('invoice.sheet.columns.item') }}</span>
      <span class="sheet-row__qty">{{ $t('invoice.sheet.columns.qty') }}</span>
      <span class="sheet-row__price">{{ $t('invoice.sheet.columns.price') }}</span>
      <span class="sheet-row__rate">{{ rateLabel }}</span>
      <span class="sheet-row__amount">{{ $t('invoice.sheet.columns.amount') }}</span>
    </div>
    <ion-reorder-group
      :disabled="readonly"
      @ion-item-reorder="onDrop"
    >
      <template
        v-for="child in children"
        :key="child.key"
      >
        <div
          v-if="child.kind === 'subtotal'"
          class="sheet-subtotal"
          :data-testid="`sheet-subtotal-${child.section}`"
        >
          <span>{{ $t('invoice.sheet.rows.subtotal') }}</span>
          <span>{{ amount(figures.subtotals.get(child.section) ?? 0) }}</span>
        </div>
        <SheetProposal
          v-else-if="child.kind === 'proposal'"
          :name="proposals?.nameOf(child.proposal) ?? ''"
          :testid="`sheet-proposal-${child.proposal.id}`"
          @accept="proposals?.accept(child.proposal.id)"
          @undo="proposals?.undo(child.proposal.id)"
        >
          <SheetLineRow
            v-for="(line, index) in child.proposal.lines"
            :key="line.uid"
            :line="line"
            :base="child.proposal.bases.get(line.uid)"
            :money="money"
            readonly
            :name="line.description"
            :first="index === 0"
            :last="index === child.proposal.lines.length - 1"
            :lifted="false"
            :place="index"
            :testid="`sheet-proposal-${child.proposal.id}-row-${line.uid}`"
          />
        </SheetProposal>
        <SheetProposal
          v-else-if="child.kind === 'edit'"
          :name="proposals?.nameOf(child.edit) ?? ''"
          :testid="`sheet-proposal-${child.edit.id}`"
          @accept="proposals?.accept(child.edit.id)"
          @undo="proposals?.undo(child.edit.id)"
        >
          <SheetLineRow
            :line="child.edit.was"
            :base="figures.bases.get(child.edit.was.uid)"
            :money="money"
            readonly
            struck
            :name="child.edit.was.description"
            :first="!child.edit.now"
            :last="!child.edit.now"
            :lifted="false"
            :place="0"
            :testid="`sheet-proposal-${child.edit.id}-was`"
          />
          <SheetLineRow
            v-if="child.edit.now"
            :line="child.edit.now"
            :base="wouldBe(child.edit.now)"
            :money="money"
            readonly
            :name="child.edit.now.description"
            :first="false"
            :last="true"
            :lifted="false"
            :place="0"
            :testid="`sheet-proposal-${child.edit.id}-now`"
          />
        </SheetProposal>
        <SheetLineRow
          v-else
          :line="child.line"
          :base="figures.bases.get(child.line.uid)"
          :money="money"
          :readonly="readonly"
          :error="errors[`row-${child.line.uid}`]"
          :name="rows.nameOf(child.line, child.index)"
          :first="child.index === 0"
          :last="child.index === last"
          :lifted="keyboard.lifted.value === child.line.uid"
          :place="child.index"
          @update:line="replace"
          @act="rows.act(child.line.uid, $event)"
          @keydown="keyboard.onKeydown(child.line.uid, $event)"
          @blur="keyboard.release()"
        />
      </template>
    </ion-reorder-group>
    <div
      v-if="!readonly"
      class="sheet-lines__add"
    >
      <ion-button
        v-for="add in ADDS"
        :key="add.kind"
        fill="clear"
        :data-testid="`sheet-add-${add.kind}`"
        @click="rows.add(add.kind)"
      >
        <HubIcon
          slot="start"
          :name="add.icon"
        />
        {{ $t(`invoice.sheet.rows.add${add.kind[0].toUpperCase()}${add.kind.slice(1)}`) }}
      </ion-button>
      <CatalogPicker
        v-if="money"
        :money="money"
        @pick="rows.add"
      />
    </div>
    <p
      v-if="errors.lines"
      class="sheet-error"
      data-testid="sheet-lines-error"
    >
      {{ errors.lines }}
    </p>
    <p
      class="sheet-live"
      aria-live="polite"
    >
      {{ keyboard.announcement.value }}
    </p>
  </div>
</template>
