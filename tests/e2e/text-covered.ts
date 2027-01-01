// The texts something else is drawn over, or that are drawn over an icon or another text: the label of a field that runs
// under its arrow is all there and cannot be read. `cutTexts` (text-cut.ts) adds them to the texts it finds
// (text-covered.spec.ts pins each case).
import type { Frame, Page } from '@playwright/test';

/** Every text of the page, or inside the first element that matches `within`, whose letters share more than 2 px with what
 *  is no part of it, whichever is in front if that is an icon or another text, and only what is in front if it is an opaque
 *  box or a picture. Laid so on purpose, and not covered: a text with an opaque background of its own (a count on an
 *  icon), one wholly under a box or beside one that is, as a panel opened over the screen hides them, one the person
 *  scrolls out from under what covers it, and one under or in a layer that floats over the page (a
 *  notice, a window). A text further down is scrolled to and the page put back, all in one go: nothing is painted. */
export async function coveredTexts(page: Page | Frame, within = ''): Promise<{ box: string; text: string }[]> {
  return page.evaluate(findCovered, within);
}

/** Runs in the page: it can only use what it declares. */
function findCovered(within: string): { box: string; text: string }[] {
  interface Area {
    l: number;
    t: number;
    r: number;
    b: number;
  }
  /** What is painted: the element a press on it lands on, where, and whether it is a mark (an icon, a text) or a box that
   *  hides what is behind it. */
  interface Painted {
    el: Element;
    /** Where it hangs from: a text written in a web component, from the slot of its shadow that shows it. */
    from: Element;
    areas: Area[];
    mark: boolean;
    text?: Text;
  }
  const SLACK = 2;
  /** The largest side of an icon's ink (its box may be as tall as its field): a drawing larger than that has room for a text laid on it. */
  const ICON = 48;
  const styles = new Map<Element, CSSStyleDeclaration>();
  const style = (el: Element): CSSStyleDeclaration => {
    const known = styles.get(el) ?? getComputedStyle(el);
    styles.set(el, known);
    return known;
  };
  /** The node above `node` as painted: the slot it is assigned to, its parent, or the host of its shadow root. */
  const above = (node: Node): Element | null => {
    const slotted = (node as Element | Text).assignedSlot;
    if (slotted) return slotted;
    if (node.parentElement) return node.parentElement;
    const root = node.parentNode;
    return root instanceof ShadowRoot ? root.host : null;
  };
  const lineage = (el: Element): Element[] => {
    const chain: Element[] = [];
    for (let at: Element | null = el; at; at = above(at)) chain.push(at);
    return chain;
  };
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

  const opacityOf = (el: Element): number => lineage(el).reduce((left, at) => left * parseFloat(style(at).opacity), 1);
  const visible = (el: Element): boolean => el.checkVisibility({ visibilityProperty: true }) && opacityOf(el) > 0.5;
  const alphaOf = (color: string): number => {
    const [, alpha] = /(?:,\s*|\/\s*)([\d.]+)\)$/.exec(/^rgba|\//.test(color) ? color : '') ?? [];
    return color === 'transparent' ? 0 : alpha === undefined ? 1 : parseFloat(alpha);
  };
  const PICTURES = new Set(['img', 'video', 'canvas', 'iframe']);
  const opaque = (el: Element): boolean =>
    PICTURES.has(el.localName) || (!(el instanceof SVGElement) && (alphaOf(style(el).backgroundColor) > 0.5 || style(el).backgroundImage.includes('url(')));
  const areaOf = (r: DOMRect): Area => ({ l: r.left, t: r.top, r: r.right, b: r.bottom });
  /** The letters of each line of `node`: the middle third of its box. */
  const lettersOf = (node: Text): Area[] => {
    const range = document.createRange();
    range.selectNodeContents(node);
    return [...range.getClientRects()]
      .filter((r) => r.width > 0.5 && r.height > 0.5)
      .map((r) => ({ l: r.left, t: r.top + r.height / 3, r: r.right, b: r.bottom - r.height / 3 }));
  };
  /** The ink of an icon: its shapes, without the room around them. */
  const inkOf = (svg: SVGSVGElement): Area[] => {
    const drawn = [...svg.querySelectorAll('path, circle, ellipse, line, polygon, polyline, rect, use')].filter((shape) => {
      const { fill, stroke } = getComputedStyle(shape);
      return !shape.closest('defs, clipPath, mask') && (fill !== 'none' || stroke !== 'none');
    });
    const ink = drawn.map((shape) => areaOf(shape.getBoundingClientRect())).filter((area) => area.r > area.l && area.b > area.t);
    const wide = Math.max(...ink.map((area) => area.r)) - Math.min(...ink.map((area) => area.l));
    const tall = Math.max(...ink.map((area) => area.b)) - Math.min(...ink.map((area) => area.t));
    return Math.max(wide, tall) > ICON ? [] : ink;
  };

  const texts: Painted[] = [];
  const others: Painted[] = [];
  const roots: (Document | ShadowRoot)[] = [document];
  const noteText = (node: Text): void => {
    const el = node.parentElement ?? above(node);
    if (!el || !node.data.trim() || el instanceof SVGElement || ['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT'].includes(el.tagName)) return;
    const areas = lettersOf(node);
    if (areas.length && visible(el)) texts.push({ el, from: above(node) ?? el, areas, mark: true, text: node });
  };
  const noteElement = (el: Element): void => {
    const areas = el instanceof SVGSVGElement ? inkOf(el) : opaque(el) ? [areaOf(el.getBoundingClientRect())] : [];
    if (areas.length && visible(el)) others.push({ el, from: el, areas, mark: el instanceof SVGSVGElement });
  };
  const collect = (root: Node): void => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let node: Node | null = walker.currentNode; node; node = walker.nextNode()) {
      if (node instanceof Text) noteText(node);
      if (!(node instanceof Element)) continue;
      noteElement(node);
      if (!node.shadowRoot) continue;
      roots.push(node.shadowRoot);
      collect(node.shadowRoot);
    }
  };

  /** What is painted at a point, from the front to the back, inside the shadow roots too. */
  const stackAt = (x: number, y: number, root: Document | ShadowRoot = document): Element[] =>
    root
      .elementsFromPoint(x, y)
      .filter((el) => el.getRootNode() === root)
      .flatMap((el) => (el.shadowRoot ? [...stackAt(x, y, el.shadowRoot), el] : [el]));
  const shared = (a: Area, b: Area): Area | null => {
    const both = { l: Math.max(a.l, b.l), t: Math.max(a.t, b.t), r: Math.min(a.r, b.r), b: Math.min(a.b, b.b) };
    return both.r - both.l > SLACK && both.b - both.t > SLACK ? both : null;
  };
  const LAYERS = new Set(['ion-modal', 'ion-popover', 'ion-alert', 'ion-action-sheet', 'ion-loading', 'ion-toast']);
  /** Whether `el` moves on its own: a layer over the page, or a box the person scrolls. */
  const moves = (el: Element): boolean => {
    const cs = style(el);
    const scrolls = /auto|scroll/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1;
    const slides = /auto|scroll/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1;
    return LAYERS.has(el.localName) || /fixed|sticky/.test(cs.position) || scrolls || slides;
  };
  /** Whether `a` and `b` are laid together for good: neither holds the other, and nothing between each and what holds
   *  them both moves. */
  const laidTogether = (a: Element, b: Element): boolean => {
    const [up, other] = [lineage(a), lineage(b)];
    if (up.includes(b) || other.includes(a)) return false;
    const holder = up.find((el) => other.includes(el));
    return ![up, other].some((chain) => chain.slice(0, holder ? chain.indexOf(holder) : undefined).some(moves));
  };
  /** Whether, at the middle of what they share, `other` is painted and spoils `text`: a box, in front of it; a mark, in
   *  front or behind, with nothing opaque between them. */
  const spoilsAt = (text: Painted, other: Painted, x: number, y: number): boolean => {
    const stack = stackAt(x, y);
    if (!stack.includes(text.el) || !stack.includes(other.el)) return false;
    const [holders, its] = [new Set(lineage(text.from)), stack.indexOf(other.el)];
    const mine = stack.findIndex((el) => holders.has(el));
    // The box right in front of the text is the one that hides it: what that box holds is judged by the box.
    if (!other.mark) return its < mine && !stack.slice(its + 1, mine).some(opaque);
    return !stack.slice(Math.min(mine, its), Math.max(mine, its)).some(opaque);
  };
  /** The scroll of every box that holds `el`, to put back. */
  const scrolledAround = (el: Element): (() => void) => {
    const before = lineage(el).map((at) => [at, at.scrollLeft, at.scrollTop] as const);
    return () => before.forEach(([at, left, top]) => at.scrollTo({ left, top, behavior: 'instant' }));
  };
  const spoils = (text: Painted, other: Painted, at: number, both: Area): boolean => {
    const [x, y] = [(both.l + both.r) / 2, (both.t + both.b) / 2];
    if (x >= 0 && y >= 0 && x < innerWidth && y < innerHeight) return spoilsAt(text, other, x, y);
    const back = scrolledAround(text.el);
    text.el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    const moved = lettersOf(text.text!)[at];
    const [dx, dy] = moved ? [moved.l - text.areas[at].l, moved.t - text.areas[at].t] : [0, 0];
    const covered = spoilsAt(text, other, x + dx, y + dy);
    back();
    return covered;
  };
  const layers = new Map<Painted, boolean>();
  /** Whether `box` is a panel opened over the screen: it hides some other text whole. */
  const isPanel = (box: Painted): boolean => {
    const known = layers.get(box);
    if (known !== undefined) return known;
    const [{ l, t, r, b }] = box.areas;
    const holds = (letters: Area): boolean => letters.l >= l && letters.t >= t && letters.r <= r && letters.b <= b;
    const panel = texts.some((text) => text.areas.every(holds) && laidTogether(text.from, box.from) && spoils(text, box, 0, text.areas[0]));
    layers.set(box, panel);
    return panel;
  };
  const covers = (text: Painted, other: Painted): boolean =>
    other !== text &&
    text.areas.some((letters, at) =>
      other.areas.some((area) => {
        const both = shared(letters, area);
        return !!both && laidTogether(text.from, other.from) && (other.mark || !isPanel(other)) && spoils(text, other, at, both);
      }),
    );

  const root = within ? document.querySelector(within) : document.body;
  if (!root) throw new Error(`coveredTexts: nothing on the page matches ${within}`);
  collect(root);
  // A press goes through some of what is painted, such as a label over its field: here everything takes it.
  const pressable = new CSSStyleSheet();
  pressable.replaceSync('* { pointer-events: auto !important; }');
  for (const at of roots) at.adoptedStyleSheets = [...at.adoptedStyleSheets, pressable];
  try {
    const found = new Map<string, { box: string; text: string }>();
    for (const text of texts) {
      const other = [...others, ...texts].find((painted) => covers(text, painted));
      if (!other) continue;
      const cut = { box: pathOf(other.el), text: (text.text?.data ?? '').replace(/\s+/g, ' ').trim() };
      found.set(`${cut.box}|${cut.text}`, cut);
    }
    return [...found.values()];
  } finally {
    for (const at of roots) at.adoptedStyleSheets = at.adoptedStyleSheets.filter((sheet) => sheet !== pressable);
  }
}
