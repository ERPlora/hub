import { afterEach, describe, expect, it } from 'vitest';

import { installSpeechRecognition, speechLog, type SpeechRecognizer } from './speech';

type Scope = { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown; __speech?: unknown };

const scope = (): Scope => window as unknown as Scope;

async function listening(): Promise<{ recognition: SpeechRecognizer; started: () => number }> {
  const recognition = new (scope().webkitSpeechRecognition as new () => SpeechRecognizer)();
  let started = 0;
  recognition.onstart = () => {
    started += 1;
  };
  recognition.start();
  await new Promise((resolve) => setTimeout(resolve, 60));
  return { recognition, started: () => started };
}

afterEach(() => {
  delete scope().SpeechRecognition;
  delete scope().webkitSpeechRecognition;
  delete scope().__speech;
});

describe('the browser speech recognition of the e2e', () => {
  it('is the browser’s, under both names, and listens a moment after it is asked to', async () => {
    installSpeechRecognition({ askMs: 30 });
    const { recognition, started } = await listening();
    expect([started(), speechLog().current]).toEqual([1, recognition]);
    expect(recognition.lang).toBe('');
  });

  it('is asked to listen once: asking the same one again fails', async () => {
    installSpeechRecognition();
    const { recognition } = await listening();
    expect(() => recognition.start()).toThrow(DOMException);
    expect(speechLog().starts).toBe(1);
  });

  it('hears what the test says as a finished sentence; stopping is not ending, and aborting is', async () => {
    installSpeechRecognition();
    const { recognition } = await listening();
    const heard: string[] = [];
    const events: string[] = [];
    recognition.onresult = (event) => heard.push(event.results[event.resultIndex].isFinal ? event.results[event.resultIndex][0].transcript : '');
    recognition.onend = () => events.push('end');
    recognition.onerror = (event) => events.push(`error:${event.error}`);
    speechLog().current?.hear('dos cafés');
    recognition.stop();
    expect([heard, events]).toEqual([['dos cafés'], []]);
    recognition.abort();
    expect([events, speechLog().current]).toEqual([['error:aborted', 'end'], null]);
  });

  it('can be a browser that refuses the microphone: asking to listen fails with the reason, and nothing listens', async () => {
    installSpeechRecognition({ error: 'not-allowed' });
    const recognition = new (scope().webkitSpeechRecognition as new () => SpeechRecognizer)();
    const events: string[] = [];
    recognition.onend = () => events.push('end');
    recognition.onerror = (event) => events.push(`error:${event.error}`);
    recognition.start();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect([events, speechLog()]).toEqual([['error:not-allowed', 'end'], { starts: 1, stops: 0, aborts: 0, current: null }]);
  });

  it('tells its failures apart from a dictation that ends with nothing heard', async () => {
    installSpeechRecognition();
    const { recognition } = await listening();
    const events: string[] = [];
    recognition.onend = () => events.push('end');
    recognition.onerror = (event) => events.push(`error:${event.error}`);
    recognition.fail('network');
    recognition.end();
    expect(events).toEqual(['error:network', 'end']);
  });
});
