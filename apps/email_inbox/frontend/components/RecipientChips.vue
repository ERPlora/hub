<script setup lang="ts">
// «To», «Cc» or «Bcc» of a draft: each address a chip (its name when it came from the customers), removed with its cross,
// and marked when a send refused it; what is typed becomes a chip at Enter, a comma or leaving the field, and Backspace
// on the empty field takes the last one off. While typing, the customers that match are offered by the browser's own
// list; picking one keeps its name.
import { UserAvatar } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { onBeforeUnmount, ref, shallowRef, useId } from 'vue';

import { mailboxes, separated } from '../../../../base/frontend/lib/addresses';
import { withoutRow } from '../../../../base/frontend/lib/form-rows';
import { useT } from '../../../../base/frontend/lib/translate';
import type { RecipientOut } from '../../../../frontend/generated/operation-types/email_inbox';

const props = withDefaults(
  defineProps<{
    label: string;
    testid: string;
    disabled?: boolean;
    /** The customers that match what is typed. */
    suggest?: (text: string) => Promise<RecipientOut[]>;
    refused?: readonly string[];
  }>(),
  { disabled: false, suggest: undefined, refused: () => [] },
);
const recipients = defineModel<RecipientOut[]>({ required: true });

/** How long after the last key the customers are asked. */
const ASK_AFTER = 200;

const t = useT();
const id = useId();
const typed = ref('');
const suggestions = shallowRef<RecipientOut[]>([]);
let asking: ReturnType<typeof setTimeout> | undefined;
onBeforeUnmount(() => clearTimeout(asking));

const shown = (one: RecipientOut) => one.name || one.address;

function add(text: string): void {
  const suggested = (address: string) => suggestions.value.find((one) => one.address === address)?.name ?? '';
  const found = mailboxes(text).map((one) => ({ address: one.address, name: one.name || suggested(one.address) }));
  if (found.length) recipients.value = [...recipients.value, ...found];
}

function commit(): void {
  add(typed.value);
  typed.value = '';
}

function remove(at: number): void {
  recipients.value = withoutRow(recipients.value, at);
}

function ask(text: string): void {
  clearTimeout(asking);
  if (!props.suggest || text.trim().length < 2) return;
  asking = setTimeout(async () => {
    suggestions.value = await props.suggest!(text.trim()).catch(() => []);
  }, ASK_AFTER);
}

function onInput(): void {
  const value = typed.value;
  if (separated(value) || suggestions.value.some((one) => one.address === value)) commit();
  else ask(value);
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' && typed.value.trim()) {
    event.preventDefault();
    commit();
  } else if (event.key === 'Backspace' && typed.value === '' && recipients.value.length) {
    remove(recipients.value.length - 1);
  }
}
</script>

<template>
  <div
    class="ei-recipients"
    :data-testid="testid"
  >
    <span
      :id="`${id}-label`"
      class="ei-recipients__label"
      :data-testid="`${testid}-label`"
    >{{ label }}</span>
    <span
      v-for="(one, at) in recipients"
      :key="`${at}-${one.address}`"
      class="ei-recipients__chip"
      :class="{ 'ei-recipients__chip--refused': refused.includes(one.address) }"
      :data-testid="`${testid}-chip-${at}`"
    >
      <UserAvatar
        :name="shown(one)"
        size="sm"
        decorative
      />
      <span
        class="ei-recipients__name"
        :title="one.address"
        :data-testid="`${testid}-chip-${at}-name`"
      >{{ shown(one) }}</span>
      <button
        v-if="!disabled"
        type="button"
        class="ei-recipients__remove"
        :aria-label="t('email_inbox.composer.removeRecipient', { name: shown(one) })"
        :title="t('email_inbox.composer.removeRecipient', { name: shown(one) })"
        :data-testid="`${testid}-chip-${at}-remove`"
        @click="remove(at)"
      >
        <HubIcon name="ion:close" />
      </button>
    </span>
    <input
      v-model="typed"
      class="ei-recipients__input"
      type="text"
      inputmode="email"
      autocomplete="off"
      :list="`${id}-suggestions`"
      :aria-labelledby="`${id}-label`"
      :disabled="disabled"
      :data-testid="`${testid}-input`"
      @input="onInput"
      @keydown="onKeydown"
      @blur="commit"
    >
    <datalist :id="`${id}-suggestions`">
      <option
        v-for="one in suggestions"
        :key="one.address"
        :value="one.address"
      >
        {{ one.name }}
      </option>
    </datalist>
  </div>
</template>

<style scoped>
.ei-recipients {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  min-height: var(--ep-touch-min);
  min-width: 0;
  flex: 1;
}
.ei-recipients__label {
  flex: none;
  min-width: 3rem;
  color: var(--ep-text-muted);
  font-size: 0.875rem;
}
.ei-recipients:focus-within .ei-recipients__label {
  color: var(--ion-color-primary);
}
.ei-recipients__chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
  padding: 2px 4px 2px 3px;
  border-radius: 999px;
  background: var(--ep-surface-muted);
  font-size: 0.875rem;
  font-weight: 600;
}
.ei-recipients__chip--refused {
  background: var(--ep-danger-tint);
  color: var(--ep-danger-text);
  box-shadow: inset 0 0 0 1px var(--ep-danger-text);
}
.ei-recipients__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ei-recipients__remove {
  display: inline-grid;
  place-items: center;
  width: 1.75rem;
  height: 1.75rem;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--ep-text-muted);
  cursor: pointer;
}
.ei-recipients__remove:hover,
.ei-recipients__remove:focus-visible {
  background: var(--ep-border);
  color: var(--ion-text-color);
}
.ei-recipients__input {
  flex: 1 1 6rem;
  min-width: 6rem;
  min-height: 2rem;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--ion-text-color);
  font: inherit;
}
</style>
