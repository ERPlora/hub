<script setup lang="ts">
// The screen of a new order (SALES_ORDER-F02): the products and, on a wide screen, the order beside them, always in
// sight; on a tablet or a phone, the bar under the products that opens it. Which one shows is its own box's width.
</script>

<template>
  <div class="take-layout">
    <div class="take-layout__main">
      <slot />
    </div>
    <aside class="take-layout__aside">
      <slot name="aside" />
    </aside>
    <div class="take-layout__bar">
      <slot name="bar" />
    </div>
  </div>
</template>

<style scoped>
.take-layout {
  container-type: inline-size;
  height: 100%;
  min-height: 0;
}

.take-layout > * {
  min-height: 0;
}

.take-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr) auto;
}

.take-layout__main {
  overflow-y: auto;
}

.take-layout__aside {
  display: none;
}

@container (min-width: 1000px) {
  .take-layout__main {
    grid-row: 1 / span 2;
  }

  .take-layout__aside {
    display: block;
    grid-column: 2;
    grid-row: 1 / span 2;
    width: 380px;
    border-inline-start: 1px solid var(--ep-border, #d9dde3);
    background: var(--ion-background-color, #fff);
  }

  .take-layout__bar {
    display: none;
  }
}
</style>
