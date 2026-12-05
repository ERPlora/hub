// A server-side list's page emptied by changes elsewhere (its rows deleted on another device) steps back to the last
// page that still has rows.
import { type Ref, watch } from 'vue';

interface PageShape {
  rows: unknown[];
  total: number;
  offset: number;
}

export function stepBackWhenEmptied(data: Ref<unknown>, pageSize: Ref<number>, goToPage: (page: number) => void): void {
  watch(data, (now) => {
    const shape = now as PageShape | undefined;
    if (shape && shape.rows.length === 0 && shape.total > 0 && shape.offset >= shape.total) {
      goToPage(Math.ceil(shape.total / pageSize.value) - 1);
    }
  });
}
