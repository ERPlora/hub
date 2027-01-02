// Lint of hub-next's TypeScript: the same presets as packages/ui (its config is not exported), and
// the rule that keeps TypeScript thin: the entry and the apps reach the server only through the SDK.
import pluginVue from 'eslint-plugin-vue';
import tseslint from 'typescript-eslint';

const restricted = ['fetch', 'EventSource', 'WebSocket', 'XMLHttpRequest'].map((name) => ({
  name,
  message: 'Network access goes through the SDK (@erplora/ui/sdk).',
}));

const SCREENS = ['frontend/**/*.{ts,vue}', 'base/frontend/**/*.{ts,vue}', 'apps/*/frontend/**/*.{ts,vue}'];

// A stored time («18:00:00») cut to «18:00» by hand is painted as the server keeps it: in 24 hours even in English,
// and unlike the time field next to it.
const cutTime = {
  selector: 'CallExpression[callee.property.name=/^(slice|substring|substr)$/][arguments.length=2][arguments.0.value=0][arguments.1.value=5]',
  message: 'A time is shown with formatTimeOfDay and handed to a TimeField with isoTime (@erplora/ui/components), never cut to HH:MM by hand.',
};
// A forced hour cycle paints «17:30» in English too, unlike every other time on the screen. The business's wall clock
// as data comes from the one module that reads it in 24 hours on purpose.
const forcedCycle = {
  selector: 'Property[key.name=/^(hourCycle|hour12)$/]',
  message: 'A time is shown with formatTimeOfDay (@erplora/ui/components), in the hour cycle of the language; the business wall clock as data is wallClockIn (base/frontend/lib/zone.ts).',
};
// Ionic draws the box of `fill` only in its `md` mode, and the shell runs in `ios`: without the mode, the field shows as
// loose text.
const boxlessField = {
  selector:
    'VElement[name=/^ion-?(input|select|textarea)$/] > VStartTag:has(VAttribute[key.name="fill"], VAttribute[key.argument.name="fill"]):not(:has(VAttribute[key.name="mode"][value.value="md"]))',
  message: 'A field with `fill` carries mode="md": in the ios mode of the shell Ionic draws no box.',
};
const WALL_CLOCK = 'base/frontend/lib/zone.ts';
// «My apps», the tab a bare `/apps` opens, lists only the apps that are on: a link that meant to turn one on left the
// person searching a tab where it is not. A link names the tab it opens.
const appsMessage =
  'Apps is reached through MY_APPS or ADD_APPS (base/frontend/lib/apps.ts): an app that is off is only in «Add apps», so a way to turn one on goes to ADD_APPS.';
const appsAddress = { selector: 'Literal[value=/^.apps(#[a-z]*)?$/]', message: appsMessage };
const appsAddressInTemplate = { selector: 'VLiteral[value=/^.apps(#[a-z]*)?$/]', message: appsMessage };
// The module that names those addresses, and the route that defines the screen.
const APPS_NAMES = ['base/frontend/lib/apps.ts', 'base/frontend/routes.ts'];

export default [
  {
    ignores: [
      'frontend/dist/**',
      'staticfiles/**',
      'node_modules/**',
      'coverage/**',
      // The uv virtualenvs, in the root and in any subproject such as reports_runner.
      '**/.venv/**',
      // live and ui submodules, linted in their repos.
      'packages/**',
    ],
  },
  ...tseslint.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  {
    files: ['**/*.vue'],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
  },
  {
    // `slot="start|end|icon-only"` on ion-* (and on HubIcon, which renders ion-icon) is the Web
    // Components slot of Ionic, not Vue 2's deprecated slot syntax.
    files: ['**/*.vue'],
    rules: { 'vue/no-deprecated-slot-attribute': ['error', { ignore: ['/^ion-/', 'HubIcon'] }] },
  },
  {
    // Vue writes the whole `class` again when a bound one changes, over the classes Ionic keeps on its modal: without
    // `overlay-hidden`, a closed one stays over the screen taking the touches.
    files: ['**/*.vue'],
    rules: {
      'vue/no-restricted-v-bind': [
        'error',
        {
          argument: 'class',
          element: '/^(ion-modal|IonModal)$/',
          message: "A bound class takes Ionic's own (overlay-hidden) off an ion-modal: use a fixed class and a bound data-* attribute.",
        },
      ],
    },
  },
  {
    files: SCREENS,
    rules: { 'no-restricted-globals': ['error', ...restricted] },
  },
  {
    files: SCREENS,
    ignores: ['**/*.{test,spec}.ts', '**/__tests__/**'],
    rules: { 'no-restricted-syntax': ['error', cutTime, forcedCycle, appsAddress] },
  },
  {
    files: [WALL_CLOCK],
    rules: { 'no-restricted-syntax': ['error', cutTime, appsAddress] },
  },
  {
    files: APPS_NAMES,
    rules: { 'no-restricted-syntax': ['error', cutTime, forcedCycle] },
  },
  {
    // The same in a template, where `no-restricted-syntax` does not look, and the fields that would draw no box.
    files: SCREENS.map((glob) => glob.replace('{ts,vue}', 'vue')),
    rules: { 'vue/no-restricted-syntax': ['error', cutTime, forcedCycle, boxlessField, appsAddress, appsAddressInTemplate] },
  },
  {
    // Functions small enough for a person to follow. What already broke a limit when it came in is in
    // eslint-suppressions.json, and `eslint` fails when one of those suppressions is no longer needed.
    rules: {
      complexity: ['error', 15],
      'max-depth': ['error', 4],
      'max-params': ['error', 3],
      'max-lines-per-function': ['error', { max: 50, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    // A Vue page is measured by blocks: the function limits see neither its template nor its style. Every physical
    // line counts, blank ones too, and the blocks over their cap today are frozen in eslint-suppressions.json.
    files: ['**/*.vue'],
    rules: { 'vue/max-lines-per-block': ['error', { template: 250, script: 300, style: 150 }] },
  },
  {
    // In tests each describe is a function, and a test's helpers take what they need.
    // The extensions are spelled out: a pattern such as `**/*.test.*` would make ESLint lint the shell scripts too.
    files: ['**/tests/**', '**/e2e/**', '**/*.{test,spec}.{ts,tsx,js,mjs,cjs,vue}'],
    rules: { 'max-params': 'off', 'max-lines-per-function': 'off' },
  },
];
