// `@erplora/ui/components` with `useConfirm` answering through the test's own spy, for a page's hoisted `vi.mock`
// (imported dynamically from its callback, as `mockIonicModal` is): the page asks, the test decides the answer.
export async function componentsConfirmingWith(importOriginal: () => Promise<unknown>, confirm: unknown) {
  return { ...((await importOriginal()) as object), useConfirm: () => ({ confirm }) };
}
