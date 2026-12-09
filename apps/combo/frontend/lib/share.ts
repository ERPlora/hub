// What the menu's «Share and QR» (`ShareDialog` of the library) shares: the address of the menus' public page, the same
// for every menu of the business, and its QR (`combo.qr.get`, served as the image file it is).
import type { ShareTarget } from '@erplora/ui/components';

import { saveFile } from '../../../../base/frontend/lib/download';
import type { Translate } from '../composables/useT';

const QR = '/api/combo/qr';

export interface MenuShare {
  targets: ShareTarget[];
  save: (name: string, blob: Blob) => Promise<boolean>;
}

export function menuShare(t: Translate, pageUrl: string): MenuShare {
  return {
    targets: [
      {
        testid: 'combo-share',
        url: pageUrl,
        label: t('combo.share.url'),
        alt: t('combo.share.qr'),
        qr: { png: `${QR}?format=png`, svg: `${QR}?format=svg` },
      },
    ],
    save: (name, blob) => saveFile(name, blob, t),
  };
}
