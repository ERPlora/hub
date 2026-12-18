// Every QR the Hub shares opens in the platform's QR window (`components/QrCardsWindow.vue`, BASE-F141): the server
// draws it, in the window's page, its PDF and the receipt printer's card, or as its image file. Before, a screen drew
// its own in the browser and printed or downloaded it its own way (`QrShare`, with the `qrcode` library), or shared it
// in `ShareDialog` of `@erplora/ui`, and none of those QR had a PDF or the receipt printer.
// The one QR the browser draws is a printed paper's, the ticket's (`lib/paper-qr.ts`). This guard reads every frontend
// source of the Hub for an import of a QR library elsewhere (`qrcode` or any other package named for the QR), or of
// `ShareDialog`, and there may be none. Its twin over the server is tests/test_guardrails_qr_cards.py.
import { relative } from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { findingsByApp, HUB, hubFrontends, linesWhere } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';

const PAPER_DRAWER = 'base/frontend/lib/paper-qr.ts';
const OWN_DIALOG = 'ShareDialog';

function specifier(node: ts.Node): string | null {
  if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) {
    return ts.isStringLiteral(node.moduleSpecifier) ? node.moduleSpecifier.text : null;
  }
  if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
    const [argument] = node.arguments;
    return argument && ts.isStringLiteral(argument) ? argument.text : null;
  }
  return null;
}

function importsTheDialog(node: ts.Node): boolean {
  if (!ts.isImportDeclaration(node) || !specifier(node)?.startsWith('@erplora/ui')) return false;
  const named = node.importClause?.namedBindings;
  return !!named && ts.isNamedImports(named) && named.elements.some((element) => (element.propertyName ?? element.name).text === OWN_DIALOG);
}

/** A package named for the QR (`qrcode`, `qr-code-styling`, `@scope/qrious`): a file of the Hub or `@erplora/ui` is none. */
function isQrLibrary(module: string | null): boolean {
  return !!module && !module.startsWith('.') && !module.startsWith('@erplora/') && /qr/i.test(module);
}

/** The lines of `text` (the file `name`) that draw a QR in the browser or share one in a dialog of its own. */
export function ownQrLines(text: string, name: string): number[] {
  return linesWhere(text, name, (node) => isQrLibrary(specifier(node)) || importsTheDialog(node));
}

const ownQr = (text: string, file: string) => (relative(HUB, file) === PAPER_DRAWER ? [] : ownQrLines(text, file));
const opensTheWindow = (text: string, file: string) =>
  linesWhere(text, file, (node) => !!specifier(node)?.endsWith('/components/QrCardsWindow.vue'));

describe('guardrail: every QR the Hub shares opens in the platform’s QR window (qr-through-the-piece)', () => {
  it('counts a QR drawn by the browser and a dialog of its own, and nothing else', () => {
    const code = [
      "import QRCode from 'qrcode';",
      "import { toDataURL } from 'qrcode';",
      "const library = await import('qrcode');",
      "import { CopyField, ShareDialog } from '@erplora/ui/components';",
      "import { ShareDialog as Share } from '@erplora/ui/components';",
      "export { toString } from 'qrcode';",
      "import QRCodeStyling from 'qr-code-styling';",
      "import QrcodeVue from 'qrcode.vue';",
      "import QRious from '@scope/qrious';",
    ].join('\n');
    expect(ownQrLines(code, 'share.ts')).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const piece = [
      "import QrCardsWindow from '../../../../base/frontend/components/QrCardsWindow.vue';",
      "import QrShareActions from '../../../../base/frontend/components/QrShareActions.vue';",
      "import { paperQr } from '../../../../base/frontend/lib/paper-qr';",
      "import { CopyField, PaperQrImage } from '@erplora/ui/components';",
      "// drawn with 'qrcode' once, on the server",
      "const name = 'qrcode';",
      "import { target } from './qr';",
      "import { qrCardsAsked } from '../../../../base/frontend/lib/qr-cards';",
    ].join('\n');
    expect(ownQrLines(piece, 'share.ts')).toEqual([]);
  });

  it('reads a component’s script at its own lines', () => {
    const component = ['<script setup lang="ts">', "import { ShareDialog } from '@erplora/ui/components';", '</script>', '<template><ShareDialog /></template>'].join('\n');
    expect(ownQrLines(component, 'Share.vue')).toEqual([2]);
  });

  it('no frontend of the Hub draws or shares a QR on its own, but the printed paper’s', async () => {
    const found = Object.values(await findingsByApp(hubFrontends({ ui: false }), ownQr)).flat();
    expect(found, 'open the QR in QrCardsWindow with a source of its cards; its image comes from the server (base.qr)').toEqual([]);
  }, NO_CLOCK);

  it('reads the screens that share a QR: each opens the window', async () => {
    const screens = await findingsByApp(hubFrontends({ ui: false }), opensTheWindow);
    expect(Object.keys(screens).length, 'the scan reads no screen that opens the QR window: it is blind').toBeGreaterThanOrEqual(4);
  }, NO_CLOCK);
});
