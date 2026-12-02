// A management screen opens on its content and explains itself in its «?» help, never with a paragraph painted
// around what it opens on: the page's test asserts `expect(paragraphsBeside(heading or list)).toEqual([])`.

/** The text of every paragraph painted next to `element`, in its own box. */
export function paragraphsBeside(element: Element): string[] {
  const siblings = [...(element.parentElement?.children ?? [])];
  return siblings.filter((sibling) => sibling !== element && sibling.tagName === 'P').map((p) => p.textContent?.trim() ?? '');
}
