import { describe, expect, it } from 'vitest';

import { mountVerifactu } from '../__tests__/mount-verifactu';
import ReasonsNotice from './ReasonsNotice.vue';

const REASONS = [
  { code: 'production_closed', message: 'ERPlora has not opened real filing with the AEAT on this server yet' },
  { code: 'hub_not_active', message: 'your ERPlora account has a pending payment or is suspended' },
];

async function setup(reasons = REASONS) {
  // The test id is no prop: it falls through to the notice, as a page's own does.
  return mountVerifactu(ReasonsNotice, { props: { tone: 'warning', intro: 'It cannot go live yet:', reasons, 'data-testid': 'reasons' } });
}

describe('ReasonsNotice', () => {
  it('says what is missing, one list item per reason, after its intro', async () => {
    const s = await setup();
    const notice = s.find('reasons');
    expect(notice.text()).toContain('It cannot go live yet:');
    expect(notice.findAll('ul > li').map((item) => item.text())).toEqual(REASONS.map((reason) => reason.message));
  });

  // The theme's reset takes the bullet off every list; `ep-prose` gives a running text's list its bullet and indent.
  it('is a running text, so its list is bulleted', async () => {
    const notice = (await setup()).find('reasons');
    expect(notice.classes()).toContain('ep-prose');
    expect(notice.find('ul').exists()).toBe(true);
  });

  it('wears the tone it is given', async () => {
    const notice = (await setup()).find('reasons');
    expect(notice.attributes('data-tone')).toBe('warning');
  });
});
