// A switch of the inbox's settings, saved at once: both its switches (MessageSettings, AutoReply) test it on screen.
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { mountInbox, settle } from '../__tests__/mount-inbox';
import { useInboxSetting } from './useInboxSetting';

let setting: ReturnType<typeof useInboxSetting>;
const Probe = defineComponent({
  setup() {
    setting = useInboxSetting('auto_reply');
    return () => h('i');
  },
});

describe('useInboxSetting', () => {
  it('goes back to how it was when the save is refused', async () => {
    const api = () => Response.json({ error: { code: 'internal_error', message: 'x' } }, { status: 500 });
    const page = await mountInbox(Probe, { api });
    await page.live();
    expect(setting.ready.value).toBe(false);
    await page.result('whatsapp_inbox.settings.get', { sign_messages: false, auto_reply: true });
    expect([setting.ready.value, setting.on.value]).toEqual([true, true]);
    await setting.save(false);
    await settle();
    expect([setting.on.value, setting.failed.value]).toEqual([true, true]);
  });
});
