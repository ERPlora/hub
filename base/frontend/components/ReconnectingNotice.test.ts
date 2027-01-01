import { InlineFeedback } from '@erplora/ui/components';
import type { LiveStatus } from '@erplora/ui/sdk';
import { afterEach, describe, expect, it } from 'vitest';
import { h } from 'vue';

import { mountBase } from '../__tests__/mount-base';
import ReconnectingNotice from './ReconnectingNotice.vue';

const placed = (status: LiveStatus | undefined) => ({ render: () => h(ReconnectingNotice, { status }) });

afterEach(() => {
  document.body.innerHTML = '';
});

describe('ReconnectingNotice', () => {
  it('says «Reconnecting…» as a warning while the live read recovers its connection', async () => {
    const m = await mountBase(placed('reconnecting'));
    const notice = m.wrapper.get('[data-testid="base-reconnecting"]');
    expect(notice.text()).toBe('Reconnecting…');
    expect(m.wrapper.findComponent(InlineFeedback).props('tone')).toBe('warning');
  });

  it('in Spanish, «Reconectando…»', async () => {
    const m = await mountBase(placed('reconnecting'), { locale: 'es' });
    expect(m.wrapper.get('[data-testid="base-reconnecting"]').text()).toBe('Reconectando…');
  });

  it.each<LiveStatus | undefined>(['loading', 'live', 'error', undefined])('says nothing while the read is %s', async (status) => {
    const m = await mountBase(placed(status));
    expect(m.wrapper.find('[data-testid="base-reconnecting"]').exists()).toBe(false);
  });
});
