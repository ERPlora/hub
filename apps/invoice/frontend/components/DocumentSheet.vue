<script setup lang="ts">
// The open document's sheet, the same for an invoice (INVOICE-F17) and a quote (INVOICE-F31): its title with its
// status and the header's buttons (`actions`), the notices under it (`notices`), then a card with what the page puts
// in it (its facts, its lines, its totals) and the buttons at its foot (`footer`). The header wraps: on a phone the
// buttons drop below instead of breaking the number or the status.
import { StatusPill, type StatusPillTone } from '@erplora/ui/components';

defineProps<{
  /** Prefix of the hooks: `<testid>-title`, `-status` and `-actions`. */
  testid: string;
  title: string;
  status: string;
  tone: StatusPillTone;
}>();
</script>

<template>
  <header class="document-sheet__header">
    <div class="document-sheet__title">
      <h2 :data-testid="`${testid}-title`">
        {{ title }}
      </h2>
      <StatusPill
        :data-testid="`${testid}-status`"
        :tone="tone"
        :label="status"
      />
    </div>
    <div class="document-sheet__buttons">
      <slot name="actions" />
    </div>
  </header>
  <slot name="notices" />
  <section class="document-sheet__card">
    <slot />
    <div
      class="document-sheet__buttons document-sheet__foot"
      :data-testid="`${testid}-actions`"
    >
      <slot name="footer" />
    </div>
  </section>
</template>

<style scoped>
.document-sheet__header {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
  margin-bottom: 0.75rem;
}
.document-sheet__title {
  display: flex;
  flex-wrap: wrap;
  flex: 1 1 auto;
  min-width: 0;
  gap: 0.5rem;
  align-items: center;
}
.document-sheet__title h2 {
  margin: 0;
  font-size: 1.15rem;
}
.document-sheet__buttons {
  display: flex;
  flex-wrap: wrap;
  flex: 0 1 auto;
  gap: 0.5rem;
  align-items: center;
  justify-content: flex-end;
  margin-inline-start: auto;
}
.document-sheet__buttons :slotted(ion-button) {
  min-height: 44px;
  white-space: nowrap;
}
.document-sheet__card {
  border: 1px solid var(--ion-border-color, #e7e2d6);
  border-radius: var(--ep-radius-sm, 10px);
  padding: 1rem;
  margin: 0.75rem 0 1rem;
  background: var(--ion-card-background, #fffdf7);
}
.document-sheet__foot {
  justify-content: flex-start;
  margin-inline-start: 0;
  margin-top: 0.6rem;
}
</style>
