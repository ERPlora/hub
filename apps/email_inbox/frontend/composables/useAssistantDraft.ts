// «Draft with the assistant»: the question goes into the assistant's box, after what was already written there (the
// help window's own way), and the assistant opens; the person sends it, and the assistant shows the email on its card
// before anything leaves. Offered only to whoever the host lets use the assistant.
import { assistantConfig, type AssistantConfig, useAssistant } from '@erplora/ui/components';
import { useSession } from '@erplora/ui/shell';
import { computed } from 'vue';

import { writeAssistantQuestion } from '../../../../base/frontend/lib/help';

function configured(): AssistantConfig | null {
  try {
    return assistantConfig();
  } catch {
    // A page mounted where no assistant is set up (the SaaS, a test) offers none.
    return null;
  }
}

export function useAssistantDraft() {
  const session = useSession();
  const config = configured();
  const allowed = computed(() => !!config && (config.canUse ? config.canUse(session) : true));

  function draft(question: string): void {
    const assistant = useAssistant();
    assistant.state.draft = writeAssistantQuestion(assistant.state.draft, question);
    assistant.setOpen(true);
  }

  return { allowed, draft };
}
