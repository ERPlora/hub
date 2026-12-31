// The WhatsApp templates an automation may send (WORKBOOK FLOW-F31): the approved ones the inbox can fill, read live
// from it, the same for the step's form and for «Try it».
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { mountFlow, settle } from '../__tests__/mount-flow';
import { useFillableTemplates } from './useFillableTemplates';

describe('useFillableTemplates', () => {
  it('reads live the approved templates the inbox can fill', async () => {
    const Host = defineComponent({
      setup() {
        const templates = useFillableTemplates();
        return () => h('i', (templates.data.value?.rows ?? []).map((row) => row.name).join(','));
      },
    });
    const m = await mountFlow(Host);
    await settle();
    await m.live();
    expect(m.params('whatsapp_inbox.template.list')).toEqual([{ fillable: true, limit: 100 }]);
    await m.result('whatsapp_inbox.template.list', { rows: [{ id: 't1', name: 'recordatorio', language: 'es', body: 'Hola', variables: 0 }], total: 1, limit: 100, offset: 0 });
    expect(m.wrapper.text()).toBe('recordatorio');
  });
});
