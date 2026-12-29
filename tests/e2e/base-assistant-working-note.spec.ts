// flow: BASE-F93 (what the assistant writes, in the person's language)
// With the app in Spanish, the model writes a working note in English beside a read («I need the items first…»), as
// the real one sometimes does, then answers in Spanish. The note is not the answer: it leaves the bubble when its read
// comes, the conversation kept in the tab has the Spanish alone (also after a reload), and in the round after the read
// the model hears its call without the note.
import { expect, test } from '@playwright/test';

import { answers, ask, lastAnswer, lastAnswerAtEachSize, openPanelInSpanish, panel } from './assistant-panel';
import { login } from './login';
import { chats, panelSpec } from './provider-helpers';
import { ENGLISH_NOTE } from './provider-note';
import { A } from './stack';

const provider = panelSpec();

const ANSWER = /^Tienes \d+ artículos\.$/;
const kept = (page: Parameters<typeof login>[0]) => page.evaluate(() => sessionStorage.getItem('erplora.assistant.history') ?? '');

test('a note in English beside a read is not the answer: the bubble and the saved conversation keep the Spanish alone', async ({ page }) => {
  await login(page, A, '/');
  await openPanelInSpanish(page);
  const before = chats(provider()).length;
  await ask(page, 'E2E-NOTE ¿Cuántos artículos tengo?');

  await expect(answers(page)).toHaveCount(1);
  await expect(lastAnswer(page)).toHaveText(ANSWER);
  await expect(panel(page)).not.toContainText(ENGLISH_NOTE);
  await lastAnswerAtEachSize(page, 'BASE-F93-working-note');
  const saved = await kept(page);
  expect(saved).toContain('artículos');
  expect(saved).not.toContain(ENGLISH_NOTE);

  // Two calls to the model: the note was written in the first; the second hears the read without it.
  const turns = chats(provider()).slice(before);
  expect(turns).toHaveLength(2);
  expect(JSON.stringify(turns[1].body)).toContain('"role":"tool"');
  expect(JSON.stringify(turns[1].body)).not.toContain(ENGLISH_NOTE);

  await page.reload();
  await expect(lastAnswer(page)).toHaveText(ANSWER);
  await expect(panel(page)).not.toContainText(ENGLISH_NOTE);
});
