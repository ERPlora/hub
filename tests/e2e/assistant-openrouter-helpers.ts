// A fetcher for the OpenRouter call tests that never answers: it hangs until the call's own timeout aborts it and then
// rejects with the abort reason. `aborted` says whether that timeout fired, so a test can prove the call gave up instead
// of waiting for ever. Shared by the owner's and the classifier's tests, which go through the same call.
export function neverAnswers(): { fetcher: (url: string, init: RequestInit) => Promise<Response>; aborted: () => boolean } {
  let signal: AbortSignal | undefined;
  const fetcher = (_url: string, init: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      signal = init.signal ?? undefined;
      signal?.addEventListener('abort', () => reject(signal?.reason as Error));
    });
  return { fetcher, aborted: () => signal?.aborted === true };
}
