// «Draft with the assistant» (EMAIL_INBOX-F19): the question goes into the assistant's box, after what was already
// written there, and the assistant opens; the person sends it and confirms the email on its card. Only for whoever the
// host lets use the assistant.
import { configureAssistant, createAssistant, installAssistant, useAssistant } from '@erplora/ui/components';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { EMPLOYEE, mountInbox, READER } from '../__tests__/mount-inbox';
import { useAssistantDraft } from './useAssistantDraft';

let captured: ReturnType<typeof useAssistantDraft> | undefined;
const Host = defineComponent({
  setup() {
    captured = useAssistantDraft();
    return () => h('div');
  },
});

function assistantFor(canUse: (session: { can: (permission: string) => boolean }) => boolean): void {
  configureAssistant({ canUse } as unknown as Parameters<typeof configureAssistant>[0]);
  installAssistant(createAssistant({ post: async () => new Response() } as unknown as Parameters<typeof createAssistant>[0]));
}

afterEach(() => {
  installAssistant(undefined);
  configureAssistant(undefined);
});

describe('useAssistantDraft', () => {
  it('writes the question in the assistant’s box and opens it', async () => {
    assistantFor(() => true);
    useAssistant().state.draft = 'Hola';
    await mountInbox(Host, { session: EMPLOYEE });
    expect(captured!.allowed.value).toBe(true);
    captured!.draft('Redacta una respuesta a Carmen');
    expect(useAssistant().state.draft).toBe('Hola\n\nRedacta una respuesta a Carmen');
    expect(useAssistant().state.open).toBe(true);
  });

  it('is offered to nobody where no assistant is configured', async () => {
    await mountInbox(Host, { session: EMPLOYEE });
    expect(captured!.allowed.value).toBe(false);
  });

  it('is offered only to whoever the host lets use the assistant', async () => {
    assistantFor((session) => session.can('email_inbox.reply'));
    await mountInbox(Host, { session: READER });
    expect(captured!.allowed.value).toBe(false);
  });
});
