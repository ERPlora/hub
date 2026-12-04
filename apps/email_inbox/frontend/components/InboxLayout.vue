<script setup lang="ts">
// The inbox's two columns inside AppPage's fill stack: the accounts at the side and the conversations taking the rest,
// each its own height chain so the list scrolls inside; one column on a phone.
defineSlots<{ accounts?: () => unknown; default?: () => unknown }>();
</script>

<template>
  <div
    class="ei-layout page-fill"
    data-testid="email-inbox-layout"
  >
    <div class="ei-layout__side">
      <slot name="accounts" />
    </div>
    <div class="ei-layout__main page-fill">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.ei-layout {
  gap: 12px;
}
.ei-layout__main {
  gap: 8px;
}
@media (min-width: 641px) {
  .ei-layout {
    display: grid;
    grid-template-columns: minmax(13rem, 15.5rem) minmax(0, 1fr);
    align-items: stretch;
  }
  .ei-layout__side {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .ei-layout__main {
    min-height: 0;
  }
}
@media (max-width: 640px) {
  .ei-layout__main {
    height: auto;
    flex: 1 0 auto;
  }
}
</style>
