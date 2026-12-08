// What the website's «Share and QR» (`ShareDialog` of the library) shares: the address and, honestly, why it opens the
// app on the owner's own device (she is signed in there, and a session gets the shell on `/`); while the site is not
// online the address still opens the team's sign-in page, and the dialog says so. With a catalog on the page, a second
// address and QR open it right at the catalog (its section's anchor), to print for the tables.
import type { ShareTarget } from '@erplora/ui/components';

import { saveFile } from '../../../../base/frontend/lib/download';
import type { Translate } from '../composables/useT';

const QR = '/api/website/qr';

export interface WebsiteShareState {
  /** The hub's public address (`website.site.get`'s `public_url`). */
  url: string;
  isLive: boolean;
  /** The page shows a catalog. */
  catalog: boolean;
}

export interface WebsiteShare {
  title: string;
  targets: ShareTarget[];
  save: (name: string, blob: Blob) => Promise<boolean>;
}

function pageTarget(t: Translate, state: WebsiteShareState): ShareTarget {
  return {
    testid: 'website-share',
    url: state.url,
    label: t('website.share.url'),
    alt: t('website.share.qr'),
    qr: { png: `${QR}?format=png`, svg: `${QR}?format=svg` },
    notes: [
      ...(state.isLive ? [] : [{ testid: 'website-share-not-live', text: t('website.share.notLive'), warning: true }]),
      { testid: 'website-share-signed-in', text: t('website.share.signedIn') },
    ],
  };
}

function catalogTarget(t: Translate, state: WebsiteShareState): ShareTarget {
  return {
    testid: 'website-share-catalog',
    url: `${state.url}#catalog`,
    label: t('website.share.catalog.url'),
    alt: t('website.share.catalog.qr'),
    qr: { png: `${QR}?format=png&target=catalog`, svg: `${QR}?format=svg&target=catalog` },
    notes: [{ testid: 'website-share-catalog-hint', text: t('website.share.catalog.hint') }],
  };
}

export function websiteShare(t: Translate, state: WebsiteShareState): WebsiteShare {
  return {
    title: t('website.share.title'),
    targets: state.catalog ? [pageTarget(t, state), catalogTarget(t, state)] : [pageTarget(t, state)],
    save: (name, blob) => saveFile(name, blob, t),
  };
}
