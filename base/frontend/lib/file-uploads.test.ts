import { describe, expect, it, vi } from 'vitest';

import { type FileUploadsOptions, useFileUploads } from './file-uploads';

type Body = Parameters<FileUploadsOptions['send']>[0];

/** A server that answers each upload only when the test says so, in order. */
function slowServer() {
  const sent: Body[] = [];
  const answers: ((name: string) => void)[] = [];
  const send = (body: Body) =>
    new Promise<{ name: string }>((resolve) => {
      sent.push(body);
      answers.push((name) => resolve({ name }));
    });
  return { sent, send, answer: (index: number, name = sent[index].name) => answers[index](name) };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function uploads(send: FileUploadsOptions['send']) {
  const finished = vi.fn();
  const queue = useFileUploads({ send, refused: (file, failure) => `${file.name}: ${String((failure as { code?: string }).code)}`, finished });
  return { ...queue, finished };
}

describe('useFileUploads', () => {
  it('sends one file at a time, each into the folder open when it was added, and counts what joins the run', async () => {
    const server = slowServer();
    const queue = uploads(server.send);
    queue.add([new File(['a'], 'a.txt')], 'Facturas');
    await settle();
    expect(queue.progress.value).toEqual({ done: 0, total: 1 });
    queue.add([new File(['b'], 'b.txt'), new File(['c'], 'c.txt')], 'Contratos');
    expect(queue.progress.value).toEqual({ done: 0, total: 3 });
    expect(server.sent).toHaveLength(1);
    server.answer(0);
    await settle();
    expect(queue.progress.value).toEqual({ done: 1, total: 3 });
    server.answer(1, 'b (1).txt');
    await settle();
    server.answer(2);
    await settle();
    expect(server.sent.map((body) => [body.folder, body.name, body.content_base64])).toEqual([
      ['Facturas', 'a.txt', 'YQ=='],
      ['Contratos', 'b.txt', 'Yg=='],
      ['Contratos', 'c.txt', 'Yw=='],
    ]);
    expect(queue.progress.value).toBeNull();
    expect(queue.finished).toHaveBeenCalledTimes(1);
    expect(queue.finished).toHaveBeenCalledWith({ saved: 3, renamed: ['b (1).txt'], failures: [] });
  });

  it('refuses a file past 25 MB without sending it, and a refusal of the server does not stop the rest', async () => {
    const send = vi.fn((body: Body) =>
      body.name === 'virus.exe' ? Promise.reject(Object.assign(new Error('x'), { code: 'base.file_type_refused' })) : Promise.resolve({ name: body.name }),
    );
    const queue = uploads(send);
    const big = new File(['x'], 'big.mp4');
    Object.defineProperty(big, 'size', { value: 25 * 1024 * 1024 + 1 });
    queue.add([big, new File(['MZ'], 'virus.exe'), new File(['k'], 'kept.txt')], '');
    await settle();
    expect(send.mock.calls.map(([body]) => body.name)).toEqual(['virus.exe', 'kept.txt']);
    expect(queue.finished).toHaveBeenCalledWith({
      saved: 1,
      renamed: [],
      failures: ['big.mp4: base.file_too_large', 'virus.exe: base.file_type_refused'],
    });
  });

  it('what is added after a run ended starts a new run with its own count and its own notice', async () => {
    const queue = uploads((body) => Promise.resolve({ name: body.name }));
    queue.add([new File(['a'], 'a.txt')], '');
    await settle();
    queue.add([new File(['b'], 'b.txt')], '');
    expect(queue.progress.value).toEqual({ done: 0, total: 1 });
    await settle();
    expect(queue.finished).toHaveBeenCalledTimes(2);
    expect(queue.finished).toHaveBeenLastCalledWith({ saved: 1, renamed: [], failures: [] });
  });

  it('nothing to add starts nothing', async () => {
    const queue = uploads(vi.fn());
    queue.add([], '');
    await settle();
    expect(queue.progress.value).toBeNull();
    expect(queue.finished).not.toHaveBeenCalled();
  });
});
