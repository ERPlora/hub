// The rows of a list that their «…» leaves alike: «supplier-invoice-0412 (1).pdf» and «supplier-invoice-0413 (1).pdf» both
// read «supplier-invoice-041… .pdf», and the person cannot tell which is which (hub#5446). A title does not help: a tablet
// and a phone show none. `cutTexts` (text-cut.ts) adds them to the texts it finds (text-alike.spec.ts pins each case).
import type { Frame, Page } from '@playwright/test';

/** The first row of a list whose text, up to the one its «…» shortens and what is written beside it, shows the same as an
 *  earlier row's though they say different things, once per list: `text` gives both whole. What a row says after that
 *  text (a size, a date) does not name it. */
export async function alikeRows(page: Page | Frame, within = ''): Promise<{ box: string; text: string }[]> {
  return page.evaluate(findAlike, within);
}

/** Runs in the page: it can only use what it declares. */
function findAlike(within: string): { box: string; text: string }[] {
  const words = (text: string): string => text.replace(/\s+/g, ' ').trim();
  const named = (el: Element): string => {
    const testid = el.getAttribute('data-testid');
    const [name] = el.classList;
    return el.localName + (testid ? `[data-testid=${testid}]` : name ? `.${name}` : '');
  };
  const pathOf = (el: Element): string => {
    const names = [named(el)];
    for (let root = el.getRootNode(); root instanceof ShadowRoot; root = root.host.getRootNode()) names.unshift(named(root.host));
    return names.join(' >> ');
  };
  /** Whether `el` ends its text in «…» now: its one line runs past it, or its clamp hides lines. */
  const shortens = (el: Element): boolean => {
    const cs = getComputedStyle(el);
    if (!/hidden|clip/.test(cs.overflowX)) return false;
    const clamp = cs.getPropertyValue('-webkit-line-clamp');
    if (clamp && clamp !== 'none') return el.scrollHeight > el.clientHeight + 1;
    return cs.textOverflow === 'ellipsis' && !/flex|grid/.test(cs.display) && el.scrollWidth > el.clientWidth;
  };
  const textsOf = (root: Node): Text[] => (root instanceof Text ? [root] : [...root.childNodes].flatMap(textsOf));
  const dotsWidth = (el: Element): number => {
    const pen = document.createElement('canvas').getContext('2d');
    if (!pen) return 0;
    pen.font = getComputedStyle(el).font;
    return pen.measureText('…').width;
  };
  /** What of `node` is read inside `box`, which shortens it: the letters short of its «…». */
  const readIn = (node: Text, box: Element): string => {
    const edges = box.getBoundingClientRect();
    const end = edges.right - parseFloat(getComputedStyle(box).paddingRight) - dotsWidth(box);
    const lastLine = edges.bottom - parseFloat(getComputedStyle(box).lineHeight || '0');
    const range = document.createRange();
    const shows = (at: number): boolean => {
      range.setStart(node, at);
      range.setEnd(node, at + 1);
      const letter = range.getBoundingClientRect();
      const line = (letter.top + letter.bottom) / 2;
      return line < edges.bottom && (line < lastLine || letter.right <= end);
    };
    let read = 0;
    while (read < node.length && shows(read)) read += 1;
    return node.data.slice(0, read);
  };
  /** What `row` says up to the text `cut` shortens and what is beside it, as it is read and as it is written. */
  const saidUpTo = (row: Element, cut: Element): { read: string; whole: string } => {
    const beside = cut === row ? cut : (cut.parentElement ?? cut);
    const said = textsOf(row).filter((node) => beside.contains(node) || node.compareDocumentPosition(beside) & Node.DOCUMENT_POSITION_FOLLOWING);
    const shown = said.filter((node) => node.parentElement?.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
    const boxOf = (node: Text): Element | undefined => shortened.find((box) => box.contains(node));
    return {
      read: words(shown.map((node) => (boxOf(node) ? readIn(node, boxOf(node)!) : node.data)).join(' ')),
      whole: words(shown.map((node) => node.data).join(' ')),
    };
  };
  /** The rows of the list `el` is in, from the first, each with its own text like `el`: siblings of one kind, one under the
   *  other. */
  const kindOf = (el: Element): string => `${el.localName}.${el.classList[0] ?? ''}`;
  const rowsOf = (a: Element, b: Element): [Element, Element] | null => {
    let [up, other] = [a, b];
    while (up.parentElement && !up.parentElement.contains(b)) up = up.parentElement;
    while (other.parentElement && !other.parentElement.contains(a)) other = other.parentElement;
    const [first, second] = [up.getBoundingClientRect(), other.getBoundingClientRect()];
    const stacked = second.top >= first.bottom - 1;
    return up.parentElement && up.parentElement === other.parentElement && kindOf(up) === kindOf(other) && stacked ? [up, other] : null;
  };
  const elementsIn = (root: ParentNode): Element[] =>
    [...root.querySelectorAll('*')].flatMap((el) => (el.shadowRoot ? [el, ...elementsIn(el.shadowRoot)] : [el]));
  const alike = (a: Element, b: Element): { box: string; text: string } | null => {
    const rows = kindOf(a) === kindOf(b) ? rowsOf(a, b) : null;
    if (!rows || words(a.textContent ?? '') === words(b.textContent ?? '')) return null;
    const [one, two] = [saidUpTo(rows[0], a), saidUpTo(rows[1], b)];
    return one.read === two.read && one.whole !== two.whole
      ? { box: pathOf(a), text: `${words(a.textContent ?? '')} = ${words(b.textContent ?? '')}` }
      : null;
  };

  const root = within ? document.querySelector(within) : document.body;
  if (!root) throw new Error(`alikeRows: nothing on the page matches ${within}`);
  const shortened = elementsIn(root).filter((el) => el.checkVisibility({ visibilityProperty: true }) && shortens(el) && words(el.textContent ?? ''));
  const found = new Map<string, { box: string; text: string }>();
  shortened.forEach((a, at) => {
    for (const b of shortened.slice(at + 1)) {
      const pair = found.has(pathOf(a)) ? null : alike(a, b);
      if (pair) found.set(pair.box, pair);
    }
  });
  return [...found.values()];
}
