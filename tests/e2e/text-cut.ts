// What a person cannot read whole on the page as it is painted now (text-cut.spec.ts pins each case):
// - Cut: part of a text lies inside a box that clips (its overflow is hidden or clip, or its paint is contained) and
//   part past its edge (more than 2 px across, more than a third of a line down) or past the curve of a rounded
//   corner, with no «…» to say there is more. Wholly past the edge is hidden on
//   purpose (a folded panel, a slide away); a box of 1 px or less, or one clipped away whole, is the screen reader's
//   text. A box that scrolls on an axis frees the text on that axis: the person scrolls to it. Not a strip of at most
//   five tabs the page did not make scrollable (an app's sections at the foot of the screen): it must show each whole,
//   so a tab its edge runs through is cut there.
// - Ellipsis: the box that cuts is the text's own block with `text-overflow: ellipsis` (which draws its «…» for a line
//   past its content by any fraction of a pixel, so the 2 px do not apply), or its line clamp cuts the lines, and
//   it is not the value an `ion-select` shows (opening it shows the options whole). A `title` that gives the text does
//   not make it whole: a tablet and a phone show none, so the person has to read it there. It does only where the text
//   is shortened on purpose (`SHORTENED`), and never inside what a screen must show whole (`whole`, such as an
//   appointment of the agenda): what one press opens whole; a table's text longer than a column grows (20 rem), a
//   description or a message, as a mail list shortens its preview, and not while the table's other columns are wider
//   than their content by what it misses (the table gives a column what another does not use); and the bar's title of a
//   screen past its two lines, as the market's bars end it, but not beside buttons with words (the bar folds them into
//   «⋮» to give it their room).
// - Split word: a word, a run of letters in a token of at most 16 characters, over two lines with no hyphen (a long
//   token such as an address may break anywhere; so may a box with `word-break: break-all` or `line-break: anywhere`);
//   and a number or a code, a figure with its hyphens («TICKET-2026-000001»), whose line breaks after one.
//   A soft hyphen ends a run: there the browser breaks the word and draws its hyphen.
//   `hyphens: auto` draws the hyphen only where the browser has the dictionary of the text's language: elsewhere the
//   word breaks at any letter, and is split. Not in the assistant's answer, whose table shares a phone's bubble out among
//   its columns and breaks their words on purpose, never scrolling sideways.
//   So is a figure and its unit that are a text of their own («120 min», «≈ 1.177,61 €»): one datum, unlike the same
//   words inside a sentence or in the assistant's answer, whose table shares its bubble out among its columns: those may wrap.
// - A field's hint (its placeholder, while the field is empty) wider than the room the field leaves its text: «…» if the
//   field draws it, cut if not. Nothing else gives it whole: the hint is what says what to write there.
// - A date or time field without room for the widest day or time of the page's language, whatever it holds.
// - What a field holds, wider than its line or longer than the lines it shows, inside what a screen must show whole
//   (such as the message a step of an automation sends) and in a field drawn as text, with no box of its own (the title
//   of a check, edited in place): it is read as any title. Elsewhere a field scrolls to its cursor.
// - What was chosen in a picker (a combobox with its list closed), on any screen: its name is all that says what was
//   chosen. Wider than its field, it is cut if the field draws no «…», and with it too while the field leaves its text
//   less than 10 rem: a field squeezed beside another, not a longer name in one with a row of its own on the narrowest
//   phone.
// - A button out of its row (button-out.ts), a text something else is drawn over (text-covered.ts) and two rows of a list
//   that their «…» leaves alike (text-alike.ts).
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import type { BrowserContext, Frame, Page } from '@playwright/test';

import { buttonsOut } from './button-out';
import { alikeRows } from './text-alike';
import { coveredTexts } from './text-covered';

export interface CutText {
  kind: 'cut' | 'ellipsis' | 'split-word' | 'out' | 'covered' | 'alike';
  /** The box that cuts it (or the block that splits the word, or what it shares its place with), through the web
   *  components that hold it. */
  box: string;
  /** The text as written, whole (the word, or the figure with its unit, for a split one); of a button out of its row,
   *  its name; of two rows alike, both. */
  text: string;
}

/** What may end in «…» with its text in its title, since one press opens it whole: a tile of the till, which adds it to
 *  the check, the excerpt of a step of an automation, which opens the step; and the bar's title of a screen. */
const SHORTENED = '.pos-tile__name, .flow-card__excerpt, .topbar-title';

/** Roboto's Latin letters, every weight: the font the Android tablets draw the Hub in, taken from the package and not
 *  from the machine, whose fonts and their settings differ from one machine to the next. */
const ROBOTO = readFileSync(createRequire(import.meta.url).resolve('@fontsource-variable/roboto/files/roboto-latin-wght-normal.woff2')).toString(
  'base64',
);

/** Runs in the page: Roboto among its fonts, once, and the Hub's font pinned to it. A page whose own font names Roboto
 *  first among those a tablet lacks, such as the website's, draws in it too. */
function drawInRoboto(woff2: string): void {
  if (![...document.fonts].some((face) => face.family === 'Roboto')) {
    const face = new FontFace('Roboto', `url(data:font/woff2;base64,${woff2})`, { weight: '100 900' });
    document.fonts.add(face);
    face.load().catch(() => undefined);
  }
  const pin = (): void => {
    document.documentElement?.style.setProperty('--ion-font-family', 'Roboto, sans-serif');
    // A notice (InlineFeedback) reads its font from --ep-font, which the Hub leaves to the system's.
    document.documentElement?.style.setProperty('--ep-font', 'Roboto, sans-serif');
  };
  pin();
  document.addEventListener('DOMContentLoaded', pin);
}

/** Draws every page and frame of `context` in Roboto, as a tablet does, also after a page reloads itself. */
export async function measureInOneFont(context: BrowserContext): Promise<void> {
  await context.addInitScript(drawInRoboto, ROBOTO);
}

/** Draws the page on view in Roboto now (once its fonts settle a list measures its columns again), and says whether
 *  Roboto loaded: a page that refused it would be measured in another font. */
export async function inRoboto(page: Page | Frame): Promise<boolean> {
  await page.evaluate(drawInRoboto, ROBOTO);
  return page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].some((face) => face.family === 'Roboto' && face.status === 'loaded');
  });
}

/** Every text of the page, or of a frame in it such as a preview, that a person cannot read whole, once per box and
 *  text; inside the elements that match `whole`, also a text shortened with a title that gives it whole. With `within`,
 *  only the texts inside the first element that matches it; none there fails. Measured once its fonts have loaded. */
export async function cutTexts(page: Page | Frame, whole = '', within = ''): Promise<CutText[]> {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const cuts = await page.evaluate(scan, { whole, within, titled: SHORTENED });
  return [
    ...cuts,
    ...(await buttonsOut(page, within)).map((button) => ({ kind: 'out' as const, ...button })),
    ...(await coveredTexts(page, within)).map((covered) => ({ kind: 'covered' as const, ...covered })),
    ...(await alikeRows(page, within)).map((rows) => ({ kind: 'alike' as const, ...rows })),
  ];
}

/** Runs in the page: it can only use what it declares. */
function scan({ whole, within, titled }: { whole: string; within: string; titled: string }): CutText[] {
  interface Edges {
    l: number;
    t: number;
    r: number;
    b: number;
  }
  const styles = new Map<Element, CSSStyleDeclaration>();
  const style = (el: Element): CSSStyleDeclaration => {
    let cs = styles.get(el);
    if (!cs) {
      cs = getComputedStyle(el);
      styles.set(el, cs);
    }
    return cs;
  };
  const clips = (value: string): boolean => value === 'hidden' || value === 'clip';
  const scrolls = (value: string): boolean => value === 'auto' || value === 'scroll';
  /** Whether a box of `cs` hides what lies past it on the axis of `overflow`: its overflow says so, or its paint is
   *  contained, as in Ionic's buttons, which clips a box whose overflow is visible. */
  const hides = (cs: CSSStyleDeclaration, overflow: string): boolean =>
    clips(overflow) || (!scrolls(overflow) && /\b(paint|content|strict)\b/.test(cs.contain));
  const words = (text: string): string => text.replace(/\s+/g, ' ').trim();

  /** The node above `node` as painted: the slot it is assigned to, its parent, or the host of its shadow root. */
  const above = (node: Node): Element | null => {
    const slotted = (node as Element | Text).assignedSlot;
    if (slotted) return slotted;
    if (node.parentElement) return node.parentElement;
    const root = node.parentNode;
    return root instanceof ShadowRoot ? root.host : null;
  };
  const named = (el: Element): string => {
    const classes = [...el.classList].slice(0, 2);
    const id = el.id ? `#${el.id}` : classes.length ? `.${classes.join('.')}` : '';
    const testid = el.getAttribute('data-testid');
    return `${el.localName}${id}${testid ? `[data-testid=${testid}]` : ''}`;
  };
  const pathOf = (el: Element): string => {
    const names = [named(el)];
    for (let root = el.getRootNode(); root instanceof ShadowRoot; root = root.host.getRootNode()) names.unshift(named(root.host));
    return names.join(' >> ');
  };
  /** An element that lays its text in its parent's lines: inline, a slot or `display: contents`. */
  const flows = (el: Element): boolean => el.localName === 'slot' || ['inline', 'contents'].includes(style(el).display);
  /** The block whose lines hold `node`: up through inline elements, slots and `display: contents`. */
  const blockOf = (node: Node): Element | null => {
    let el = above(node);
    while (el && flows(el)) el = above(el);
    return el;
  };
  /** The edges `el` is painted to, in the scale its text is painted in: a field's label drawn smaller once the field
   *  holds a value is scaled, with the box it is cut by. */
  const edgesOf = (el: Element): Edges => {
    const r = el.getBoundingClientRect();
    const laid = el instanceof HTMLElement ? el : null;
    const sx = laid?.offsetWidth ? r.width / laid.offsetWidth : 1;
    const sy = laid?.offsetHeight ? r.height / laid.offsetHeight : 1;
    const l = r.left + el.clientLeft * sx;
    const t = r.top + el.clientTop * sy;
    return { l, t, r: l + el.clientWidth * sx, b: t + el.clientHeight * sy };
  };
  const pastX = (rects: DOMRect[], box: Edges): boolean => rects.some((r) => r.left < box.l - 2 || r.right > box.r + 2);
  // A line's box is taller than its letters: a third of it past the edge is where the letters start to go.
  const pastY = (rects: DOMRect[], box: Edges): boolean =>
    rects.some((r) => Math.max(box.t - r.top, r.bottom - box.b) > Math.max(2, r.height / 3));
  const overlaps = (r: DOMRect, box: Edges, x: boolean, y: boolean): boolean =>
    (!x || (Math.min(r.right, box.r) - Math.max(r.left, box.l) > 1)) && (!y || (Math.min(r.bottom, box.b) - Math.max(r.top, box.t) > 1));
  /** Whether a box of `cs` clips on both axes, and so along its rounded corners. */
  const clipsRound = (cs: CSSStyleDeclaration): boolean => hides(cs, cs.overflowX) && hides(cs, cs.overflowY);
  /** How far the curve of a corner of `el` reaches into its box, across and down, as painted. */
  const curveOf = (el: Element, radius: string, box: Edges): { x: number; y: number } => {
    const outer = el.getBoundingClientRect();
    const [across, down = across] = radius.split(' ');
    const px = (length: string, side: number): number => (length.endsWith('%') ? (parseFloat(length) / 100) * side : parseFloat(length));
    const x = px(across, outer.width);
    const y = px(down, outer.height);
    // A radius past half its side, as a pill's 999px, is drawn as that half.
    const drawn = Math.min(1, (box.r - box.l) / (2 * x), (box.b - box.t) / (2 * y));
    return { x: x * drawn, y: y * drawn };
  };
  /** Whether the point `across` and `down` from a corner lies past its curve. */
  const pastArc = (curve: { x: number; y: number }, across: number, down: number): boolean =>
    across < curve.x && down < curve.y && ((curve.x - across) / curve.x) ** 2 + ((curve.y - down) / curve.y) ** 2 > 1;
  /** Whether a rounded corner of `el` runs through `rects`: the letters, the middle third of a line's box, reach past
   *  its curve. */
  const pastCurve = (el: Element, rects: DOMRect[], box: Edges): boolean => {
    const cs = style(el);
    const topLeft = curveOf(el, cs.borderTopLeftRadius, box);
    const topRight = curveOf(el, cs.borderTopRightRadius, box);
    const bottomLeft = curveOf(el, cs.borderBottomLeftRadius, box);
    const bottomRight = curveOf(el, cs.borderBottomRightRadius, box);
    return rects.some((r) => {
      const inset = Math.min(2, r.width / 2);
      const left = r.left + inset - box.l;
      const right = box.r - r.right + inset;
      const top = r.top + r.height / 3 - box.t;
      const bottom = box.b - r.bottom + r.height / 3;
      return pastArc(topLeft, left, top) || pastArc(topRight, right, top) || pastArc(bottomLeft, left, bottom) || pastArc(bottomRight, right, bottom);
    });
  };
  const clamps = (cs: CSSStyleDeclaration): boolean => {
    const clamp = cs.getPropertyValue('-webkit-line-clamp');
    return !!clamp && clamp !== 'none' && cs.getPropertyValue('-webkit-box-orient') === 'vertical';
  };

  /** A strip of at most five tabs that the page did not make scrollable: as iOS's tab bar and Material's navigation bar,
   *  it shows each tab whole, so when it slides its edge cuts what it runs through. */
  const holdsWhole = (el: Element): boolean =>
    el.localName === 'ion-segment' && !el.classList.contains('segment-scrollable') && el.querySelectorAll('ion-segment-button').length <= 5;
  /** Whether `el` hides what lies past its left or right edge: it clips, or it is a strip of tabs that slides. */
  const cutsX = (el: Element, cs: CSSStyleDeclaration): boolean => hides(cs, cs.overflowX) || (scrolls(cs.overflowX) && holdsWhole(el));

  type Axes = { x: boolean; y: boolean };
  /** On which axes the person scrolls to what lies past an edge, and whether they scroll it out from under a corner. */
  type Free = Axes & { corner: boolean };
  /** Marks free the axes on which `el` scrolls to the part of `rects` past its edge, and the corners if it scrolls. */
  const freeIn = (el: Element, cs: CSSStyleDeclaration, rects: DOMRect[], box: Edges, free: Free): void => {
    if (scrolls(cs.overflowY) && el.scrollHeight > el.clientHeight) free.corner = true;
    if (scrolls(cs.overflowX) && !holdsWhole(el) && pastX(rects, box)) free.x = true;
    if (scrolls(cs.overflowY) && pastY(rects, box)) free.y = true;
  };
  /** Whether `el`, the text's own block, draws «…» in the line of `rects`: its content runs past it and the text
   *  reaches its end. */
  const drawsDots = (el: Element, rects: DOMRect[], box: Edges): boolean => {
    const cs = style(el);
    if (cs.textOverflow !== 'ellipsis' || /flex|grid/.test(cs.display) || el.scrollWidth <= el.clientWidth) return false;
    return rects.some((r) => r.right > box.r - parseFloat(cs.paddingRight));
  };
  /** Whether some of `rects` is painted inside `el`, a box of more than a pixel. */
  const showsPart = (el: Element, cs: CSSStyleDeclaration, rects: DOMRect[], box: Edges): boolean =>
    el.clientWidth > 1 && el.clientHeight > 1 && rects.some((r) => overlaps(r, box, cutsX(el, cs), hides(cs, cs.overflowY)));
  /** What `el` does to `rects`: lets them fit, hides them whole, or cuts them on some axes. `own`: it is the text's
   *  own block. */
  const verdictOf = (el: Element, rects: DOMRect[], free: Free, own: boolean): 'fits' | 'hidden' | Axes => {
    const cs = style(el);
    const box = edgesOf(el);
    freeIn(el, cs, rects, box, free);
    const x = cutsX(el, cs) && !free.x && (pastX(rects, box) || (own && drawsDots(el, rects, box)));
    const y = hides(cs, cs.overflowY) && !free.y && pastY(rects, box);
    const curve = !free.corner && clipsRound(cs) && pastCurve(el, rects, box);
    if (!x && !y && !curve) return 'fits';
    return showsPart(el, cs, rects, box) ? { x: x || curve, y: y || curve } : 'hidden';
  };
  /** The box that cuts `rects` and on which axes, or null: the first one, going up, that shows part and hides part. */
  const cutterOf = (node: Text, rects: DOMRect[]): ({ box: Element } & Axes) | null => {
    const free = { x: false, y: false, corner: false };
    const own = blockOf(node);
    for (let el = above(node); el && el !== document.documentElement; el = above(el)) {
      if (flows(el)) continue;
      const verdict = verdictOf(el, rects, free, el === own);
      if (verdict === 'hidden') return null;
      if (verdict !== 'fits') return { box: el, ...verdict };
    }
    return null;
  };
  /** Whether the box draws its own «…» where it cuts the text. */
  const shortened = (node: Text, cut: { box: Element } & Axes): boolean => {
    const cs = style(cut.box);
    const own = blockOf(node) === cut.box;
    const dotsX = own && cs.textOverflow === 'ellipsis' && !/flex|grid/.test(cs.display);
    return (!cut.x || dotsX) && (!cut.y || clamps(cs));
  };
  /** The widest a table's column grows: a text longer than it, a description or a message, the table shortens. */
  const columnMaxPx = 20 * parseFloat(style(document.documentElement).fontSize);
  /** Whether `rects` are a table's text that its column shows whole, or puts under the row: one up to its widest. */
  const tableShows = (node: Text, rects: DOMRect[]): boolean =>
    !!node.parentElement?.closest('tr > [data-column]') && Math.max(...rects.map((r) => r.right)) - Math.min(...rects.map((r) => r.left)) <= columnMaxPx;
  /** Whether `node` is the bar's title beside a button that shows words at the end of the bar, out of its «⋮»: letters
   *  painted on it, not its name for screen readers nor a count such as the bell's. */
  const besideWords = (node: Text): boolean => {
    const end = node.parentElement?.closest('.app-topbar .topbar-title')?.closest('ion-toolbar')?.querySelector(':scope > ion-buttons[slot="end"]');
    const buttons = [...(end?.querySelectorAll('ion-button') ?? [])].filter((button) => !button.closest('ion-popover'));
    const showsWords = (text: Text): boolean =>
      /\p{L}/u.test(text.data) && !forScreenReaders(text) && !!text.parentElement?.checkVisibility({ visibilityProperty: true });
    return buttons.some((button) => textsOf(button).some(showsWords));
  };
  const textsOf = (root: Node): Text[] => (root instanceof Text ? [root] : [...root.childNodes].flatMap(textsOf));
  /** Whether a text that ends in «…» is given whole: a title around it where it is shortened on purpose, or it is the
   *  value an ion-select shows. Never what must show whole there, a table's text its column shows whole, nor the bar's
   *  title beside buttons with words. */
  const readable = (node: Text, text: string, rects: DOMRect[]): boolean => {
    if ((whole && node.parentElement?.closest(whole)) || tableShows(node, rects) || besideWords(node)) return false;
    const byTitle = !!node.parentElement?.closest(`${titled}, tr > [data-column]`);
    for (let el = above(node); el; el = above(el)) {
      if (byTitle && words(el.getAttribute('title') ?? '').includes(text)) return true;
      const part = el.getAttribute('part') ?? '';
      const root = el.getRootNode();
      if (/\b(text|placeholder)\b/.test(part) && root instanceof ShadowRoot && root.host.localName === 'ion-select') return true;
    }
    return false;
  };

  const found = new Map<string, CutText>();
  const note = (cut: CutText): void => {
    found.set(`${cut.kind}|${cut.box}|${cut.text}`, cut);
  };
  const rectsOf = (range: Range): DOMRect[] => [...range.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5);
  const linesOf = (range: Range): number => new Set(rectsOf(range).map((r) => Math.round(r.top))).size;

  /** The room a table's columns have over their content, measured as the table measures them: with `data-measuring`
   *  on it, its stylesheet lays every cell's content out whole. A pixel a column is left for the rounding of their
   *  widths. */
  const spares = new Map<Element, number>();
  const measureSpare = (table: Element): number => {
    const cells = [...table.querySelectorAll<HTMLElement>('tr > [data-column]')].filter((cell) => cell.closest('table') === table);
    const widths = new Map<string, number>();
    const needs = new Map<string, number>();
    const most = (into: Map<string, number>, key: string, px: number): void => void into.set(key, Math.max(into.get(key) ?? 0, px));
    for (const cell of cells) most(widths, cell.dataset.column ?? '', cell.getBoundingClientRect().width);
    table.setAttribute('data-measuring', '');
    try {
      for (const cell of cells) {
        const cs = style(cell);
        const sides = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'] as const;
        const content = cell.firstElementChild?.getBoundingClientRect().width ?? 0;
        most(needs, cell.dataset.column ?? '', sides.reduce((px, side) => px + parseFloat(cs[side]), content));
      }
    } finally {
      table.removeAttribute('data-measuring');
    }
    const spare = [...widths].reduce((px, [key, width]) => px + Math.max(0, width - (needs.get(key) ?? width)), 0);
    return spare - widths.size;
  };
  /** Whether the table of a cell's text cut short could show it whole: its columns have the room it misses. */
  const tableCouldShow = (node: Text, rects: DOMRect[], box: Element): boolean => {
    const table = node.parentElement?.closest('[data-column]')?.closest('table');
    if (!table) return false;
    if (!spares.has(table)) spares.set(table, measureSpare(table));
    const missing = Math.max(...rects.map((r) => r.right)) - edgesOf(box).r;
    return missing > 0 && (spares.get(table) ?? 0) >= missing;
  };

  const measureCut = (node: Text, rects: DOMRect[]): void => {
    const cut = cutterOf(node, rects);
    if (!cut) return;
    const text = words(node.textContent ?? '');
    const dots = shortened(node, cut);
    if (dots && readable(node, text, rects) && !tableCouldShow(node, rects, cut.box)) return;
    note({ kind: dots ? 'ellipsis' : 'cut', box: pathOf(cut.box), text });
  };
  /** Whether this browser breaks `word` at its syllables with a hyphen in the language of `block`. */
  const hyphenated = new Map<string, boolean>();
  const drawsHyphen = (block: Element, word: string): boolean => {
    const lang = block.closest('[lang]')?.getAttribute('lang') ?? document.documentElement.lang;
    const key = `${lang}|${word}`;
    if (!hyphenated.has(key)) {
      const probe = Object.assign(document.createElement('div'), { lang, textContent: word });
      probe.style.cssText = 'position: absolute; width: 0; hyphens: auto; overflow-wrap: normal; word-break: normal';
      document.body.append(probe);
      const range = document.createRange();
      range.selectNodeContents(probe);
      hyphenated.set(key, linesOf(range) > 1);
      probe.remove();
    }
    return hyphenated.get(key) ?? false;
  };
  /** Notes the number or code in `token` that ends on another line. A longer one is the name of a file, which may break. */
  const noteBrokenCode = (node: Text, token: RegExpMatchArray, range: Range): void => {
    const code = /[\p{L}\p{N}-]*\p{N}[\p{L}\p{N}-]*/u.exec(token[0]);
    if (!code || !/.-./.test(code[0]) || code[0].length > 24) return;
    const [first, last] = [code.index, code.index + code[0].length - 1].map((at) => lineOf(node, (token.index ?? 0) + at, range));
    if (first !== last) note({ kind: 'split-word', box: pathOf(blockOf(node) ?? document.body), text: code[0] });
  };
  const measureSplit = (node: Text, range: Range): void => {
    const block = blockOf(node);
    if (!block) return;
    const cs = style(block);
    if (cs.wordBreak === 'break-all' || cs.lineBreak === 'anywhere') return;
    const content = node.textContent ?? '';
    const answer = !!block.closest('.assistant-md');
    if (/^(≈\s)?\d[\d.,:]*\s\S{1,4}$/.test(content.trim()) && !answer) {
      note({ kind: 'split-word', box: pathOf(block), text: words(content) });
      return;
    }
    const hyphenates = (word: string): boolean => cs.hyphens === 'auto' && (answer || drawsHyphen(block, word));
    for (const token of content.matchAll(/\S+/g)) {
      if (!answer) noteBrokenCode(node, token, range);
      // Its length in letters: a soft hyphen (U+00AD) marks a syllable and takes no room.
      if (token[0].replaceAll('\u00AD', '').length > 16) continue;
      for (const run of token[0].matchAll(/[\p{L}\p{N}]{2,}/gu)) {
        const at = (token.index ?? 0) + (run.index ?? 0);
        const split = lineOf(node, at, range) !== lineOf(node, at + run[0].length - 1, range);
        if (split && !hyphenates(run[0])) note({ kind: 'split-word', box: pathOf(block), text: run[0] });
      }
    }
  };
  /** The line the character at `at` sits on, by its own rect: the last of its range, since a syllable that starts a
   *  line after a soft hyphen carries in its range the hyphen drawn at the end of the line before. */
  const lineOf = (node: Text, at: number, range: Range): number => {
    range.setStart(node, at);
    range.setEnd(node, at + 1);
    return Math.round(rectsOf(range).at(-1)?.top ?? 0);
  };
  /** A clip that leaves nothing of the box painted: the text is there for screen readers only. */
  const clippedAway = (el: Element): boolean => {
    const cs = style(el);
    return cs.clipPath === 'inset(50%)' || /^rect\(0(px)?,? 0(px)?,? 0(px)?,? 0(px)?\)$/.test(cs.clip);
  };
  const forScreenReaders = (node: Text): boolean => {
    for (let el = above(node); el; el = above(el)) if (clippedAway(el)) return true;
    return false;
  };
  const measure = (node: Text): void => {
    const holder = node.parentElement;
    if (!holder || ['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT'].includes(holder.tagName)) return;
    if (!words(node.textContent ?? '') || forScreenReaders(node)) return;
    let painted: Element | null = holder;
    while (painted && style(painted).display === 'contents') painted = above(painted);
    if (!painted?.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = rectsOf(range);
    if (!rects.length) return;
    measureCut(node, rects);
    if (linesOf(range) > 1) measureSplit(node, range);
  };
  /** The width `field` leaves its text. Not clientWidth: Chrome's leaves an input's padding out already. */
  const roomOf = (field: HTMLInputElement): number => {
    const cs = style(field);
    const sides = ['borderLeftWidth', 'borderRightWidth', 'paddingLeft', 'paddingRight'] as const;
    return sides.reduce((left, side) => left - parseFloat(cs[side]), field.offsetWidth);
  };
  const measureHint = (field: HTMLInputElement): void => {
    if (!field.placeholder || !field.matches(':placeholder-shown')) return;
    if (!field.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
    const cs = style(field);
    const room = roomOf(field);
    const pen = document.createElement('canvas').getContext('2d');
    if (!pen || room <= 1) return;
    pen.font = getComputedStyle(field, '::placeholder').font;
    if (pen.measureText(field.placeholder).width <= room + 2) return;
    note({ kind: cs.textOverflow === 'ellipsis' ? 'ellipsis' : 'cut', box: pathOf(field), text: words(field.placeholder) });
  };
  /** The least a picker leaves the name of what was chosen before its «…» is right. */
  const pickerRoomPx = 10 * parseFloat(style(document.documentElement).fontSize);
  /** How a picker shortens the name of what was chosen in it, once that is wider than its room; null if it may. */
  const pickerCut = (field: HTMLInputElement | HTMLTextAreaElement): CutText['kind'] | null => {
    if (!(field instanceof HTMLInputElement) || field.getAttribute('role') !== 'combobox' || field.ariaExpanded === 'true') return null;
    if (style(field).textOverflow !== 'ellipsis') return 'cut';
    return roomOf(field) < pickerRoomPx ? 'ellipsis' : null;
  };
  /** The widest a day and a time read in the page's language: «12/22/2026» and «12:00 PM». */
  const noon = new Date(2026, 11, 22, 12);
  const spoken = document.documentElement.lang || 'en';
  const widestDay = noon.toLocaleDateString(spoken, { day: '2-digit', month: '2-digit', year: 'numeric' });
  const widestTime = noon.toLocaleTimeString(spoken, { timeStyle: 'short' });
  /** A date or time field (PickerField) cannot be scrolled to the rest of what it holds, and half a time is another
   *  time: it has room for the widest day or time, whatever it holds now, also while it is empty. */
  const measureMoment = (field: HTMLInputElement, picker: Element): void => {
    if (!field.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
    const pen = document.createElement('canvas').getContext('2d');
    if (!pen) return;
    pen.font = style(field).font;
    const text = picker.querySelector('.ep-picker-field__popover--time') ? widestTime : widestDay;
    if (pen.measureText(text).width > roomOf(field) + 1) note({ kind: 'cut', box: `${pathOf(field)} in ${picker.querySelector('ion-input')?.getAttribute('data-testid')}`, text });
  };
  /** Whether `field` is drawn as text, with no box of its own nor Ionic's: a title edited in place. */
  const drawnAsText = (field: Element): boolean => {
    const cs = style(field);
    const bare = [cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth].every((px) => parseFloat(px) === 0);
    return bare && cs.backgroundColor === 'rgba(0, 0, 0, 0)' && !field.closest('ion-input, ion-textarea, ion-searchbar');
  };
  const measureValue = (field: HTMLInputElement | HTMLTextAreaElement): void => {
    const picker = field.closest('.ep-picker-field');
    if (picker && field instanceof HTMLInputElement) return measureMoment(field, picker);
    if (!field.value || !field.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
    if (field.scrollWidth <= field.clientWidth + 2 && field.scrollHeight <= field.clientHeight + 2) return;
    const kind = (whole && field.closest(whole)) || drawnAsText(field) ? 'cut' : pickerCut(field);
    if (kind) note({ kind, box: pathOf(field), text: words(field.value) });
  };
  const walk = (root: Node): void => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let node: Node | null = walker.currentNode; node; node = walker.nextNode()) {
      if (node instanceof Text) measure(node);
      if (node instanceof HTMLInputElement) measureHint(node);
      if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) measureValue(node);
      if (node instanceof Element && node.shadowRoot) walk(node.shadowRoot);
    }
  };
  const root = within ? document.querySelector(within) : document.body;
  if (!root) throw new Error(`cutTexts: nothing on the page matches ${within}`);
  walk(root);
  return [...found.values()];
}
