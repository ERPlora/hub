// How many accounts the business has connected, for the inbox of whoever configures when it shows none: with none,
// «There is no email account yet.»; with some, «You have no access to any email account.». Asked only while needed.
import { describe, expect, it } from 'vitest';
import { defineComponent, h, type PropType } from 'vue';

import { account, mountInbox } from '../__tests__/mount-inbox';
import { useConnectedCount } from './useConnectedCount';

let captured: ReturnType<typeof useConnectedCount> | undefined;

const Host = defineComponent({
  props: { needed: { type: Boolean as PropType<boolean>, required: true } },
  setup(props) {
    captured = useConnectedCount(() => props.needed);
    return () => h('div');
  },
});

describe('useConnectedCount', () => {
  it('asks nothing while it is not needed', async () => {
    const m = await mountInbox(Host, { props: { needed: false } });
    expect(m.params('email_inbox.account.list')).toEqual([]);
    expect(captured!.value).toBeUndefined();
  });

  it('counts every connected account once it is needed', async () => {
    const m = await mountInbox(Host, { props: { needed: true } });
    await m.live();
    expect(m.params('email_inbox.account.list')).toEqual([{ settings: true }]);
    await m.result('email_inbox.account.list', { rows: [account(), account({ id: 'a2' })] });
    expect(captured!.value).toBe(2);
  });
});
