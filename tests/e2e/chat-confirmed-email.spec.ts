// flow: CHAT-F10 CHAT-F11
// The email of an answer of the team carries what the team wrote only once the customer opened their conversation's
// link, in a hidden Chrome with no session (chat-helpers.ts): a customer starts a conversation with their email on the
// chat page and the team answers through its API; the email that answer leaves, as the Hub writes it for its delivery,
// says only that the business answered, with the link. The email's link opened in another browser confirms the email,
// and the next answer's email carries its text. A conversation of before, whose browser already kept the link's key
// while nothing had confirmed its email, is confirmed by opening that link again. The page opened with the link
// captured in the three sizes, in Spanish.
import { execFileSync } from 'node:child_process';

import { expect, test } from '@playwright/test';

import {
  atEachSize,
  BUSINESS,
  chatSpec,
  conversationOf,
  customerBrowser,
  emailLink,
  keptKey,
  messagesBy,
  newestAnswerEmail,
  openChat,
  startChat,
  teamAnswers,
  teamAt,
} from './chat-helpers';
import { HUB_DIR } from './paths';
import { psql } from './psql';

test.describe.configure({ mode: 'serial' });

const CARMEN = `carmen.${Date.now()}@cliente.example`;
const FIRST_ANSWER = 'Sí, el sábado a las 10.';
const NEXT_ANSWER = 'Te esperamos el sábado.';
const LETTER = '--- the letter ---';
const run = chatSpec();

/** Whether the conversation `id` has its email confirmed: `t` or `f`. */
const confirmed = (id: string): string => psql(`select email_confirmed_at is not null from chat_conversation where id = '${id}'`);

/** The body of the email of the newest answer of the team in the conversation `id`, as the Hub writes it to deliver it. */
function newestAnswerLetter(id: string): string {
  const code = `
from apps.chat.models import Message
from apps.chat.queries.reply_emails import letter_of
from live.context import Scope, system_context
answer = Message.objects.filter(conversation_id=${JSON.stringify(id)}, author="team").latest("created_at")
print(${JSON.stringify(LETTER)})
print(letter_of(system_context(Scope("host", "a")), answer)["body"])
`;
  const printed = execFileSync('uv', ['run', 'python', 'manage.py', 'shell', '--hub', 'a', '-c', code], { cwd: HUB_DIR, encoding: 'utf8' });
  return printed.split(LETTER).at(-1) ?? '';
}

test('CHAT-F10: an answer’s email carries what the team wrote only once the customer opens their conversation’s link', async ({ browser }) => {
  const { page } = run.customer;
  await openChat(page);
  await startChat(page, CARMEN, '¿Tenéis hueco el sábado por la mañana?');
  const { context } = await teamAt(browser, '/');
  const id = (await conversationOf(context, CARMEN))!.id;

  await teamAnswers(context, id, FIRST_ANSWER);
  await expect.poll(() => newestAnswerEmail(id), { message: 'the answer’s email leaves' }).toBe('sent');
  expect(confirmed(id), 'the browser that started it confirms nothing').toBe('f');
  const unconfirmed = newestAnswerLetter(id);
  expect(unconfirmed).toContain(`${BUSINESS} te ha contestado en el chat. Lee la respuesta y sigue la conversación aquí:`);
  expect(unconfirmed).not.toContain(FIRST_ANSWER);

  const key = emailLink(CARMEN);
  const fromTheEmail = await customerBrowser(browser);
  try {
    await openChat(fromTheEmail.page, `/${key}`);
    await expect(messagesBy(fromTheEmail.page, 'agent')).toHaveCount(1);
    await expect.poll(() => confirmed(id), { message: 'opening the email’s link confirms the email' }).toBe('t');
    await atEachSize(fromTheEmail.page, 'confirmed-email', () => expect(messagesBy(fromTheEmail.page, 'agent')).toBeVisible());

    await teamAnswers(context, id, NEXT_ANSWER);
    await expect.poll(() => newestAnswerEmail(id), { message: 'the next answer’s email leaves' }).toBe('sent');
    expect(newestAnswerLetter(id)).toContain(NEXT_ANSWER);

    // A conversation of before: this browser kept the link's key while nothing had confirmed its email.
    psql(`update chat_conversation set email_confirmed_at = null where id = '${id}'`);
    expect(await keptKey(fromTheEmail.page)).toBe(key);
    await openChat(fromTheEmail.page, `/${key}`);
    await expect(messagesBy(fromTheEmail.page, 'agent')).toHaveCount(2);
    await expect.poll(() => confirmed(id), { message: 'the same link opened again confirms it' }).toBe('t');
  } finally {
    await fromTheEmail.context.close();
  }
});
