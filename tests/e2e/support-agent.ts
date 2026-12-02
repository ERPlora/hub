// ERPlora's support as the stack's SaaS has it: what it keeps of a person's conversation, and an agent's answer, kept
// there as the one their mail brings and told to the Hub by the SaaS's own worker pass.
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';

import { MAIL_DIR, REPO_DIR } from './helpers';
import { STACK } from './stack';

const SAAS_DIR = resolve(process.env.E2E_SAAS_DIR || join(REPO_DIR, 'saas'));

const START = `import json, os, uuid
from django.contrib.auth import get_user_model
from support.models import Conversation, Message
said = json.loads(os.environ['SUPPORT_SAID'])
user = get_user_model().objects.get(email=said['email'])
`;

/** Runs `code` in the stack's SaaS, with `said` as its data, and gives the last line it prints. */
function inSaas(code: string, said: Record<string, unknown>): string {
  const out = execFileSync('uv', ['run', 'python', 'manage.py', 'shell', '-v', '0', '-c', START + code], {
    cwd: SAAS_DIR,
    encoding: 'utf8',
    env: {
      ...process.env,
      DB_NAME: STACK.saasDatabase,
      HUB_INTERNAL_URL: `http://127.0.0.1:${STACK.hubPort}`,
      EMAIL_FILE_PATH: MAIL_DIR,
      SUPPORT_SAID: JSON.stringify(said),
    },
  });
  return out.trim().split('\n').at(-1) ?? '';
}

/** `email` has never written to support. */
export const forgetConversation = (email: string): string => inSaas('Conversation.objects.filter(user=user).delete()', { email });

export interface KeptMessage {
  text: string;
  origin: string;
  hub: string | null;
  page: string;
  files: string[];
}

/** The last message `email` wrote, as erplora.com keeps it. */
export function lastWritten(email: string): KeptMessage {
  const code = `message = Message.objects.filter(conversation__user=user, author='customer').order_by('id').last()
print(json.dumps({'text': message.text, 'origin': message.origin, 'hub': message.hub and message.hub.slug, 'page': message.page, 'files': [file.name for file in message.attachments.all()]}))`;
  return JSON.parse(inSaas(code, { email })) as KeptMessage;
}

/** Whether erplora.com has the conversation of `email` as read up to its last message. */
export function isRead(email: string): boolean {
  const code = `conversation = Conversation.objects.get(user=user)
last = conversation.messages.order_by('id').last()
print(json.dumps(bool(conversation.customer_read_at and conversation.customer_read_at >= last.created_at)))`;
  return JSON.parse(inSaas(code, { email })) as boolean;
}

/** Sam, of support, answers `email` with `text` and, if given, a text file called `file`; the Hub is told at once. */
export function supportAnswers(email: string, text: string, file = ''): void {
  const code = `from support.attachments import IncomingFile
from support.gateway.deliveries import deliver_pass
from support.services.messages import add_agent_message
files = [IncomingFile(said['file'], 'text/plain', b'Step by step. ' * 200)] if said['file'] else []
add_agent_message(Conversation.objects.get(user=user), author_name='Sam', text=said['text'], files=files, received_id=f'<{uuid.uuid4()}@e2e.test>')
print(json.dumps(deliver_pass()))`;
  const told = JSON.parse(inSaas(code, { email, text, file })) as { told?: number };
  if (told.told !== 1) throw new Error(`support-agent.ts: the Hub was not told of the answer: ${JSON.stringify(told)}`);
}
