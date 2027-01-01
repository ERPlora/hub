// The cuts of screens-text-fits.spec.ts already seen that wait on their issue: declared there with their issue, still
// measured, and set here against what the walk saw. Matched by screen, size, kind and text, never by box, whose id
// changes from one run to the next.

/** A text the walk saw cut on a screen at a size. */
export interface SeenCut {
  screen: string;
  size: string;
  kind: string;
  box: string;
  text: string;
}

/** A cut already seen whose fix is `issue`: its line goes when the issue is fixed. */
export interface DeclaredCut {
  screen: string;
  size: string;
  kind: string;
  text: string;
  issue: string;
}

/** The cuts of a window already seen whose fix is `issue`, whatever its rows say and at any size: those of `kind` in the
 *  boxes named `box`, in the windows whose name holds `window`. */
export interface DeclaredWindow {
  window: string;
  kind: string;
  box: string;
  issue: string;
}

/** A text without its figures: the number of a document changes from one run to the next. */
const withoutFigures = (text: string): string => text.replace(/\d+/g, '#');

const covers = (declared: DeclaredCut, cut: SeenCut): boolean =>
  declared.screen === cut.screen && declared.size === cut.size && declared.kind === cut.kind && [cut.text, withoutFigures(cut.text)].includes(declared.text);

const coversWindow = (declared: DeclaredWindow, cut: SeenCut): boolean =>
  cut.screen.includes(declared.window) && declared.kind === cut.kind && declared.box === cut.box;

/** `againstDeclared`, for the windows a press opens. */
export function againstDeclaredWindows(seen: readonly SeenCut[], declared: readonly DeclaredWindow[]): { undeclared: SeenCut[]; gone: DeclaredWindow[] } {
  return {
    undeclared: seen.filter((cut) => !declared.some((line) => coversWindow(line, cut))),
    gone: declared.filter((line) => !seen.some((cut) => coversWindow(line, cut))),
  };
}

/** What fails the walk: the cuts no line declares, and the declared lines whose cut no longer shows. */
export function againstDeclared(seen: readonly SeenCut[], declared: readonly DeclaredCut[]): { undeclared: SeenCut[]; gone: DeclaredCut[] } {
  return {
    undeclared: seen.filter((cut) => !declared.some((line) => covers(line, cut))),
    gone: declared.filter((line) => !seen.some((cut) => covers(line, cut))),
  };
}
