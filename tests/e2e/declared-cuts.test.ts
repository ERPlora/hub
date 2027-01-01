// A cut the class check of clipped texts (screens-text-fits.spec.ts) has already seen and that waits on its issue is
// declared in the spec, with its screen, size, kind, text and issue. It is still measured: the walk fails on a cut that
// is not declared, and on a declared one that no longer shows, so the line is removed once its issue is fixed. The box
// does not count: its id changes from one run to the next (`ion-input-2-label`).
import { describe, expect, it } from 'vitest';

import { againstDeclared, againstDeclaredWindows, type DeclaredCut, type DeclaredWindow, type SeenCut } from './declared-cuts';

const ISSUE = 'https://github.com/ERPlora/hub/issues/3107';
const LABEL: DeclaredCut = { screen: '/verifactu/recovery', size: '820-assistant', kind: 'ellipsis', text: 'Nº de factura', issue: ISSUE };

const seen = (parts: Partial<SeenCut> = {}): SeenCut => ({
  screen: '/verifactu/recovery',
  size: '820-assistant',
  kind: 'ellipsis',
  box: 'div#ion-input-2-label',
  text: 'Nº de factura',
  ...parts,
});

describe('againstDeclared: the cuts seen, set against the ones declared with their issue', () => {
  it('with nothing declared, every cut seen fails', () => {
    const cut = seen();
    expect(againstDeclared([cut], [])).toEqual({ undeclared: [cut], gone: [] });
  });

  it('a declared cut that shows is neither a failure nor gone, whatever box it shows in', () => {
    expect(againstDeclared([seen({ box: 'div#ion-input-7-label' })], [LABEL])).toEqual({ undeclared: [], gone: [] });
  });

  it('a declared cut that no longer shows is gone: its line has to go', () => {
    expect(againstDeclared([], [LABEL])).toEqual({ undeclared: [], gone: [LABEL] });
  });

  it('another text cut on the same screen and size is not covered by the line', () => {
    const other = seen({ text: 'Fecha de la factura', box: 'div#ion-input-3-label' });
    expect(againstDeclared([seen(), other], [LABEL])).toEqual({ undeclared: [other], gone: [] });
  });

  it('the same text at another size, of another kind or on another screen is not covered either', () => {
    const elsewhere = [seen({ size: '375' }), seen({ kind: 'cut' }), seen({ screen: '/verifactu/records' })];
    expect(againstDeclared(elsewhere, [LABEL])).toEqual({ undeclared: elsewhere, gone: [LABEL] });
  });

  it('a figure is matched by its place in the text, as the number of a document changes from one run to the next', () => {
    const numbered = { ...LABEL, text: 'FACT-#-#' };
    const other = seen({ text: 'TICKET-2026-000006' });
    expect(againstDeclared([seen({ text: 'FACT-2026-000003' }), other], [numbered])).toEqual({ undeclared: [other], gone: [] });
  });
});

describe('againstDeclaredWindows: the cuts of a window declared for a part of it, whatever its rows say', () => {
  const COLUMNS: DeclaredWindow = { window: '«Columns», task-tasks-columns', kind: 'split-word', box: 'th', issue: ISSUE };
  const heading = seen({ screen: '/task/tasks · «Columns», task-tasks-columns', kind: 'split-word', box: 'th', text: 'Responsable' });

  it('a cut of that window, kind and box is declared at any size and with any text', () => {
    expect(againstDeclaredWindows([heading, { ...heading, size: '375', text: 'Prioridad' }], [COLUMNS])).toEqual({ undeclared: [], gone: [] });
  });

  it('the same cut in another window, in another box or of another kind is not', () => {
    const others = [{ ...heading, screen: '/task/tasks' }, { ...heading, box: 'span.status-pill__label' }, { ...heading, kind: 'cut' }];
    expect(againstDeclaredWindows(others, [COLUMNS])).toEqual({ undeclared: others, gone: [COLUMNS] });
  });
});
