<script lang="ts">
/** A fact of an open document: what it says (several things, one under the other), or the documents it links to. */
export interface DocumentFact {
  key: string;
  label: string;
  value?: string | readonly string[];
  links?: readonly { id: string; number: string; to: string }[];
}
</script>

<script setup lang="ts">
// The facts of an open document in a grid, the same on an invoice (INVOICE-F17) and a quote (INVOICE-F31): each one
// named by its label and hooked as `<testid>-<key>`, then any other the page writes in the slot.
import { RouterLink } from 'vue-router';

defineProps<{
  /** Prefix of each fact's hook. */
  testid: string;
  fields: readonly DocumentFact[];
}>();

const said = (field: DocumentFact): readonly string[] => (typeof field.value === 'string' ? [field.value] : (field.value ?? []));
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
        <RouterLink
          v-for="link in field.links"
          :key="link.id"
          class="document-facts__link"
          :to="link.to"
          :data-testid="`${testid}-${field.key}-link`"
        >
          {{ link.number }}
        </RouterLink>
      </dd>
      <template v-else>
        <dd
          v-for="(line, index) in said(field)"
          :key="index"
          :data-testid="`${testid}-${field.key}`"
        >
          {{ line }}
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
.document-facts__link {
  display: inline-block;
  margin-inline-end: 0.5rem;
  color: var(--ion-color-primary, #3880ff);
  font-weight: 600;
  text-decoration: none;
}
</style>
