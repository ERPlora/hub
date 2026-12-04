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

const covers = (declared: DeclaredCut, cut: SeenCut): boolean =>
  declared.screen === cut.screen && declared.size === cut.size && declared.kind === cut.kind && declared.text === cut.text;

/** What fails the walk: the cuts no line declares, and the declared lines whose cut no longer shows. */
export function againstDeclared(seen: readonly SeenCut[], declared: readonly DeclaredCut[]): { undeclared: SeenCut[]; gone: DeclaredCut[] } {
  return {
    undeclared: seen.filter((cut) => !declared.some((line) => covers(line, cut))),
    gone: declared.filter((line) => !seen.some((cut) => covers(line, cut))),
  };
}
