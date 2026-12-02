<script setup lang="ts">
// The facts of an open document in a grid, the same on an invoice (INVOICE-F17) and a quote (INVOICE-F31): each one
// named by its label and hooked as `<testid>-<key>`, then any other the page writes in the slot (a fact that links,
// or says several things).
defineProps<{
  /** Prefix of each fact's hook. */
  testid: string;
  fields: readonly { key: string; label: string; value: string }[];
}>();
</script>

<template>
  <dl class="document-facts">
    <div
      v-for="field in fields"
      :key="field.key"
    >
      <dt>{{ field.label }}</dt>
      <dd :data-testid="`${testid}-${field.key}`">
        {{ field.value }}
      </dd>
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
</style>
