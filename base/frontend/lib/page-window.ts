// The rows a server-side table follows with one live read: a desk turns its pages one at a time; a phone grows the
// window from its page at the end of its scroll, up to the longest page the server gives, past which it pages too
// (the table's `maxWindow`).
import { computed, ref } from 'vue';

/** The most rows one page of a list read holds (`limit`). */
export const PAGE_MAX = 100;

export function usePageWindow(size = 50) {
  /** 0-based, as the DataTable counts. */
  const page = ref(0);
  const pageSize = ref(size);
  /** Pages the window holds from `page` on: 1 on a desk; each end of a phone's scroll adds one. */
  const windowPages = ref(1);

  function goToPage(n: number): void {
    page.value = n;
    windowPages.value = 1;
  }

  function setPageSize(n: number): void {
    pageSize.value = n;
    goToPage(0);
  }

  function loadMore(): void {
    windowPages.value += 1;
  }

  const window = computed(() => ({
    limit: Math.min(pageSize.value * windowPages.value, PAGE_MAX),
    offset: page.value * pageSize.value,
  }));

  return { page, pageSize, window, goToPage, setPageSize, loadMore };
}
