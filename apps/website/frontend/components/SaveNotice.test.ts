// SaveNotice: above the editor, why a save was refused; nothing while there is none, or once the person has changed
// something that only its fields had to say.
import { InlineFeedback } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { mountWebsite } from '../__tests__/mount-website';
import SaveNotice from './SaveNotice.vue';

const REFUSED = { status: 422, code: 'invalid_payload', message: 'Check the highlighted details.' };
const notice = async (props: Record<string, unknown>, locale: 'en' | 'es' = 'en') =>
  (await mountWebsite(SaveNotice, { props, locale })).wrapper.findComponent(InlineFeedback);

describe('SaveNotice', () => {
  it('says that the page was not saved and why, in the danger tone', async () => {
    const shown = await notice({ error: REFUSED, shown: true });
    expect([shown.attributes('data-testid'), shown.props('tone'), shown.props('heading')]).toEqual(['website-save-error', 'danger', 'The website could not be saved']);
    expect(shown.text()).toContain('Check the highlighted details.');
    expect((await notice({ error: REFUSED, shown: true }, 'es')).props('heading')).toBe('No se pudo guardar la página web');
  });

  it('says nothing without a refusal, or with nothing left to say of it', async () => {
    expect([(await notice({ error: null, shown: false })).exists(), (await notice({ error: REFUSED, shown: false })).exists()]).toEqual([false, false]);
  });
});
