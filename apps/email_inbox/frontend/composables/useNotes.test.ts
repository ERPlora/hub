// The internal notes of a conversation (EMAIL_INBOX-F17): adding one (the box empties once it is kept, and keeps the text
// with the reason of a refusal), and deleting one, asked first naming it.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { mountInbox } from '../__tests__/mount-inbox';
import { useNotes } from './useNotes';

const mocks = vi.hoisted(() => ({ confirm: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/components')>()),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));
afterEach(() => mocks.confirm.mockReset());

let captured: ReturnType<typeof useNotes> | undefined;
const Host = defineComponent({
  setup() {
    captured = useNotes(() => 'c1');
    return () => h('div');
  },
});

const NOTE = { id: 'n1', conversation_id: 'c1', text: 'Prefiere tardes', author_id: 'p1', author_name: 'Marta', created_at: '2026-12-03T10:00:00Z', can_delete: true };

async function setup(answer: [number, unknown]) {
  const m = await mountInbox(Host, { api: () => Response.json(answer[1], { status: answer[0] }) });
  return { ...m, notes: captured! };
}

describe('useNotes', () => {
  it('adds the note written and empties the box', async () => {
    const s = await setup([201, NOTE]);
    s.notes.text.value = 'Prefiere tardes';
    await s.notes.add('Prefiere tardes');
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([['/api/email_inbox/notes', { id: 'c1', text: 'Prefiere tardes' }]]);
    expect(s.notes.text.value).toBe('');
    expect(s.notes.error.value).toBe('');
  });

  it('keeps the text with the reason of a refusal', async () => {
    const s = await setup([403, { error: { code: 'permission_denied', message: 'You may not.' } }]);
    s.notes.text.value = 'Hola';
    await s.notes.add('Hola');
    expect(s.notes.text.value).toBe('Hola');
    expect(s.notes.error.value).toBe('You may not.');
  });

  it('asks before deleting a note, naming it, and deletes it only when told', async () => {
    const s = await setup([200, { id: 'n1' }]);
    mocks.confirm.mockResolvedValue(false);
    await s.notes.remove(NOTE);
    expect(mocks.confirm).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Delete this note?', message: 'Prefiere tardes', tone: 'danger', confirmLabel: 'Delete note' }),
    );
    expect(s.sent()).toEqual([]);
    mocks.confirm.mockResolvedValue(true);
    await s.notes.remove(NOTE);
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([['/api/email_inbox/notes/delete', { id: 'n1' }]]);
  });

  it('says why a note could not be deleted', async () => {
    const s = await setup([403, { error: { code: 'permission_denied', message: 'Not yours.' } }]);
    mocks.confirm.mockResolvedValue(true);
    await s.notes.remove(NOTE);
    expect(s.notes.deleteError.value).toBe('Not yours.');
  });
});
