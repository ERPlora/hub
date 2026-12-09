<script setup lang="ts">
// The fields of a record read in a window, each label with its value: «My record» and a time-off request.
defineProps<{
  /** The window's testid: the list is `<testid>-fields` and each field `<testid>-field`. */
  testid: string;
  fields: ReadonlyArray<readonly [string, string]>;
}>();
</script>

<template>
  <dl
    class="staff-record"
    :data-testid="`${testid}-fields`"
  >
    <div
      v-for="[label, value] in fields"
      :key="label"
      class="staff-record__field"
      :data-testid="`${testid}-field`"
    >
      <dt>{{ label }}</dt>
      <dd>{{ value }}</dd>
    </div>
  </dl>
</template>

<style scoped>
.staff-record {
  display: grid;
  gap: 10px;
  margin: 0;
}
.staff-record__field {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  font-size: 14px;
}
.staff-record__field dt {
  flex: none;
  color: var(--ion-color-medium-shade, #5f5f5f);
}
.staff-record__field dd {
  min-width: 0;
  margin: 0;
  font-weight: 500;
  text-align: right;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
</style>
