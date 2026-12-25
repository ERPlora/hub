// Where the guardrails that read the hub's own styles look (`offBrandBlues`, `paleWarningInks` of @erplora/ui).
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const HUB_STYLES = {
  /** The root of the hub: the globs are relative to it. */
  root: join(dirname(fileURLToPath(import.meta.url)), '..', '..'),
  /** base's and the apps' components and sheets, and the sheets of the pages Django serves. */
  sources: ['base/frontend/**/*.{vue,css}', 'apps/*/frontend/**/*.{vue,css}', 'base/static/**/*.css'],
};
