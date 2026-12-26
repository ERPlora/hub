// The question every change of a date of a series asks (APPOINTMENT-F04, F14), the same from the panel and from a drag.
import { FormModal } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { click, mountAppointment, settle } from '../__tests__/mount-appointment';
import SeriesScopeDialog from './SeriesScopeDialog.vue';

describe('SeriesScopeDialog', () => {
  it.each([
    ['en', 'Edit repeating appointment', 'This appointment only', 'This and all following appointments'],
    ['es', 'Editar cita periódica', 'Solo esta cita', 'Esta y todas las siguientes'],
  ] as const)('in %s, asks with its words and passes the answer on', async (locale, title, one, following) => {
    const s = await mountAppointment(SeriesScopeDialog, { props: { open: true, testid: 'scope' } });
    await s.setLocale(locale);
    await settle();
    expect(s.wrapper.getComponent(FormModal).props('title')).toBe(title);
    expect(s.inDoc('scope-this')?.textContent).toContain(one);
    expect(s.inDoc('scope-following')?.textContent).toContain(following);
    await click(s.inDoc('scope-following'));
    expect(s.wrapper.emitted('choose')).toEqual([['following']]);
  });
});
