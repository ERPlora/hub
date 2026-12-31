// The key of a write's attempt, put by the page and never by the model: a new one per write, the same one when the
// model calls that very write again after it did not end well, so the server, which answers a key it already has with
// what it made, does it once.
import { pageReply } from '@erplora/ui/components';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { embedHubHome, forgetHubHome } from '../__tests__/hub-home';
import { attemptKeys, withoutKeys } from './assistant-attempt-keys';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SEND = 'chat.message.send';
const answer = { operation: SEND, input: { conversation_id: 'c1', text: 'Abrimos a las nueve' } };

const ok = pageReply({ answer: {}, ran: { operation: SEND, kind: 'command', app: 'chat', app_name: 'Chat', outcome: 'ok' } });
const failedWith = (code: string) =>
  pageReply({ answer: { error: { code, message: 'x' } }, ran: { operation: SEND, kind: 'command', app: 'chat', app_name: 'Chat', outcome: 'error' } });

beforeEach(() => embedHubHome({ attempt_keys: { [SEND]: ['client_key'] } }));
afterEach(forgetHubHome);

describe('the key of an attempt', () => {
  it('is a new UUID in the field the server marks, beside the rest of the input', () => {
    const input = attemptKeys().keyed(answer);
    expect(input).toEqual({ ...answer.input, client_key: expect.stringMatching(UUID) });
  });

  it.each(['msg-1', '0193f0a1-7c2e-7b3a-9d4e-1f2a3b4c5d6e'])('is the page own even if the model wrote one (%s)', (made) => {
    const input = attemptKeys().keyed({ ...answer, input: { ...answer.input, client_key: made } });
    expect(input.client_key).toMatch(UUID);
    expect(input.client_key).not.toBe(made);
  });

  it('is not put in a write whose schema marks none, nor where the page does not know them', () => {
    expect(attemptKeys().keyed({ operation: 'chat.conversation.close', input: { id: 'c1' } })).toEqual({ id: 'c1' });
    forgetHubHome();
    expect(attemptKeys().keyed(answer)).toEqual(answer.input);
  });

  it('is the same when the model calls the same write again before it ended well, whatever the order of its data', () => {
    const keys = attemptKeys();
    const first = keys.keyed(answer);
    const again = keys.keyed({ operation: SEND, input: { text: 'Abrimos a las nueve', conversation_id: 'c1', client_key: 'x' } });
    expect(again.client_key).toBe(first.client_key);
    keys.ended(answer, failedWith('unexpected_response'));
    expect(keys.keyed(answer).client_key).toBe(first.client_key);
  });

  it('is another one for another write', () => {
    const keys = attemptKeys();
    const first = keys.keyed(answer);
    expect(keys.keyed({ ...answer, input: { ...answer.input, text: 'Y cerramos a las doce' } }).client_key).not.toBe(first.client_key);
  });

  it('is another one once the write was made, or once the server says its key made something else', () => {
    const keys = attemptKeys();
    const first = keys.keyed(answer);
    keys.ended(answer, ok);
    const second = keys.keyed(answer);
    expect(second.client_key).not.toBe(first.client_key);
    keys.ended(answer, failedWith('chat.attempt_key_reused'));
    expect(keys.keyed(answer).client_key).not.toBe(second.client_key);
  });
});

describe('the input without its keys', () => {
  it('is what the card shows: the rest, as the model wrote it', () => {
    expect(withoutKeys(SEND, { ...answer.input, client_key: 'k' })).toEqual(answer.input);
    expect(withoutKeys('chat.conversation.close', { id: 'c1' })).toEqual({ id: 'c1' });
  });
});
