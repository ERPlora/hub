<script lang="ts">
/** A button at the end of a line, only its icon: its label is its accessible name and its title. */
export interface FactAction {
  icon: string;
  label: string;
  disabled?: boolean;
  press: () => void;
}

/** A line of a fact that says more than its words: a note under them, a button at their end. */
export interface FactLine {
  text: string;
  note?: string;
  action?: FactAction;
}

/** A fact of an open document: what it says (several things, one under the other), or the documents it names, each a link when it has a page to go to. */
export interface DocumentFact {
  key: string;
  label: string;
  value?: string | readonly (string | FactLine)[];
  links?: readonly { id: string; number: string; to?: string }[];
}
</script>

<script setup lang="ts">
// The facts of an open document in a grid, the same on an invoice (INVOICE-F17) and a quote (INVOICE-F31): each one
// named by its label and hooked as `<testid>-<key>`, then any other the page writes in the slot.
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { RouterLink } from 'vue-router';

defineProps<{
  /** Prefix of each fact's hook. */
  testid: string;
  fields: readonly DocumentFact[];
}>();

const said = (field: DocumentFact): readonly FactLine[] =>
  (typeof field.value === 'string' ? [field.value] : (field.value ?? [])).map((line) => (typeof line === 'string' ? { text: line } : line));
</script>

<template>
  <dl class="document-facts">
    <div
      v-for="field in fields"
      :key="field.key"
    >
      <dt>{{ field.label }}</dt>
      <dd
        v-if="field.links"
        :data-testid="`${testid}-${field.key}`"
      >
        <template
          v-for="link in field.links"
          :key="link.id"
        >
          <RouterLink
            v-if="link.to"
            class="document-facts__document document-facts__document--link"
            :to="link.to"
            :data-testid="`${testid}-${field.key}-link`"
          >
            {{ link.number }}
          </RouterLink>
          <span
            v-else
            class="document-facts__document"
            :data-testid="`${testid}-${field.key}-number`"
          >
            {{ link.number }}
          </span>
        </template>
      </dd>
      <template v-else>
        <dd
          v-for="(line, index) in said(field)"
          :key="index"
          :data-testid="`${testid}-${field.key}`"
        >
          <span class="document-facts__line">
            <span>{{ line.text }}</span>
            <ion-button
              v-if="line.action"
              fill="clear"
              class="document-facts__action"
              :disabled="line.action.disabled"
              :aria-label="line.action.label"
              :title="line.action.label"
              :data-testid="`${testid}-${field.key}-action`"
              @click="line.action.press()"
            >
              <HubIcon
                slot="icon-only"
                :name="line.action.icon"
              />
            </ion-button>
          </span>
          <small
            v-if="line.note"
            class="document-facts__note"
            :data-testid="`${testid}-${field.key}-note`"
          >
            {{ line.note }}
          </small>
        </dd>
      </template>
    </div>
    <slot />
  </dl>
</template>

<style scoped>
.document-facts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
  gap: 0.35rem 0.75rem;
  margin: 0.5rem 0;
}
.document-facts dt,
.document-facts :slotted(dt) {
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: var(--ion-color-medium, #8a8577);
  margin: 0;
}
.document-facts dd,
.document-facts :slotted(dd) {
  margin: 0 0 0.4rem;
  font-weight: 500;
  word-break: break-word;
}
.document-facts__document {
  display: inline-block;
  margin-inline-end: 0.5rem;
}
.document-facts__document--link {
  color: var(--ion-color-primary, #0091ce);
  font-weight: 600;
  text-decoration: none;
}
.document-facts__line {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}
.document-facts__action {
  flex: none;
  margin-block: -0.4rem;
}
.document-facts__note {
  display: block;
  font-weight: 400;
  color: var(--ion-color-medium, #8a8577);
}
</style>
