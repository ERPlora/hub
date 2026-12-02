// A management screen of the Hub does not open with a fixed paragraph that explains it: what a screen is for and how
// it works is read in its app's help («?»), which comes from the app's WORKBOOK in each language. Those paragraphs are
// written with a key named `…intro…` or `…subtitle`, so this guard reads the code of base and of each app for one.
// Only the places listed in KEPT may paint theirs, each with the keys it paints and why: pages without help (public,
// before signing in, or of an app whose help is not ready), the API's own documentation, a dialog, an empty state and a
// notice about the state of the screen.
// The list only shrinks: an entry whose file no longer paints one of its keys fails too.
import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

import { HUB, findingsByApp, hubFrontends } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';

const MOVE_IT =
  'take the paragraph out of the screen and make sure the app’s help («?», its WORKBOOK in es and en) explains it';

const KEPT: Record<string, { keys: string[]; why: string }> = {
  'base/frontend/pages/LoginPage.vue': {
    keys: ['base.access.pinIntro', 'base.access.accountIntro'],
    why: 'before signing in: there is no help yet',
  },
  'base/frontend/pages/SwitchUserPage.vue': {
    keys: ['base.switchUser.intro'],
    why: 'before choosing who uses the device: there is no help yet',
  },
  'base/frontend/pages/ApiDocsPage.vue': {
    keys: ['base.apiDocs.intro'],
    why: 'the API’s documentation itself, without a help button: it says how to call the API',
  },
  'apps/invoice/frontend/pages/PublicInvoicePage.vue': {
    keys: ['invoice.public.intro'],
    why: 'the public page a customer opens from the invoice’s link',
  },
  'apps/online_booking/frontend/pages/PreviewPage.vue': {
    keys: ['online_booking.door.intro', 'online_booking.preview.intro'],
    why: 'the public booking page as a customer sees it',
  },
  'apps/tip/frontend/pages/SettingsPage.vue': {
    keys: ['tip.settings.intro'],
    why: 'Tips has no help («?») yet: its WORKBOOK is not ready for the help window',
  },
  'apps/customer/frontend/pages/CustomerSearchPreviewPage.vue': {
    keys: ['customer.playground.intro'],
    why: 'a preview of the customer search, outside the app’s screens',
  },
  'apps/invoice/frontend/components/SubstituteModal.vue': {
    keys: ['invoice.substitute.intro'],
    why: 'a dialog: it says what confirming it does',
  },
  'base/frontend/components/AssistantSetupEmpty.vue': {
    keys: ['base.assistant.setupIntro'],
    why: 'the assistant’s empty state',
  },
  'base/frontend/components/SystemDeviceNotices.vue': {
    keys: ['base.system.deviceNotices.intro'],
    why: 'shown only while this device cannot let anyone know: a notice about its state',
  },
  'apps/customer/frontend/components/HealthPanel.vue': {
    keys: ['customer.health.intro'],
    why: 'shown only without the customer’s permission: what noting allergies needs',
  },
  'apps/printing/frontend/components/SystemPrinterCard.vue': {
    keys: ['printing.systemCard.downloadIntro'],
    why: 'shown only when this device lacks the ERPlora app, beside its downloads',
  },
  'apps/verifactu/frontend/components/RepresentationGrant.vue': {
    keys: ['verifactu.grant.intro'],
    why: 'the consent the law asks for, read before signing the representation',
  },
};

const KEY = /['"`]([A-Za-z_]\w*(?:\.\w+)+)['"`]/g;

const isIntro = (key: string): boolean => {
  const last = key.split('.').at(-1) ?? '';
  return /intro/i.test(last) || last === 'subtitle';
};

/** The intro keys `text` names, by the line (1-based) each is on. */
export function introKeys(text: string): { key: string; line: number }[] {
  return text.split('\n').flatMap((content, index) =>
    [...content.matchAll(KEY)].flatMap(([, key]) => (isIntro(key) ? [{ key, line: index + 1 }] : [])),
  );
}

/** The lines of `file` that name an intro key its entry in `kept` does not list. */
export function unlistedIntros(text: string, file: string, kept = KEPT): number[] {
  const listed = kept[relative(HUB, file)]?.keys ?? [];
  return introKeys(text)
    .filter(({ key }) => !listed.includes(key))
    .map(({ line }) => line);
}

describe('guardrail: a screen of the Hub explains itself in its help, not with a fixed paragraph', () => {
  it('finds the intro and subtitle keys a file names, and nothing else', () => {
    const page = [
      '<template>',
      "  <p class=\"series__intro\">{{ $t('invoice.series.intro') }}</p>",
      "  <p>{{ t(own ? 'base.role.introOwn' : 'base.role.introduction') }}</p>",
      "  <h1>{{ t('base.profile.subtitle') }}</h1>",
      "  <p data-testid=\"series-intro\">{{ $t('invoice.series.title') }}</p>",
      "  <p>{{ t('customer.stage.lead') }} {{ t('base.profile.subtitleHint') }}</p>",
      '</template>',
      '<script setup lang="ts">',
      "import Intro from './intro.vue';",
      "const help = t('sale.departments.intro', { tax });",
      '</script>',
    ].join('\n');
    expect(introKeys(page)).toEqual([
      { key: 'invoice.series.intro', line: 2 },
      { key: 'base.role.introOwn', line: 3 },
      { key: 'base.role.introduction', line: 3 },
      { key: 'base.profile.subtitle', line: 4 },
      { key: 'sale.departments.intro', line: 10 },
    ]);

    const file = join(HUB, 'apps/demo/frontend/pages/DemoPage.vue');
    const kept = { 'apps/demo/frontend/pages/DemoPage.vue': { keys: ['invoice.series.intro'], why: 'a sample' } };
    expect(unlistedIntros(page, file, kept)).toEqual([3, 3, 4, 10]);
  });

  it('no screen of base or of an app paints one, outside the places kept', async () => {
    const found = await findingsByApp(hubFrontends({ ui: false }), unlistedIntros);
    expect(found, MOVE_IT).toEqual({});
  }, NO_CLOCK);

  it('every place kept still paints each key it is kept for, so the list only shrinks', () => {
    const stale = Object.entries(KEPT).flatMap(([file, { keys }]) => {
      const named = new Set(introKeys(readFileSync(join(HUB, file), 'utf8')).map(({ key }) => key));
      return keys.filter((key) => !named.has(key)).map((key) => `${file}: ${key}`);
    });
    expect(stale, 'remove from KEPT what its file no longer paints').toEqual([]);
  });
});
