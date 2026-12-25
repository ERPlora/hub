// A record removed from the screen that follows it races the live notice that it is gone. The answer to the removal is
// held as on a slow connection, so the notice arrives first, and the screen is watched from inside the page, so a notice
// painted only for a moment still counts.
import type { Page } from '@playwright/test';

/** The answer to the requests of `path` waits `ms` once it has arrived, as on a slow connection. */
export async function holdAnswer(page: Page, path: string, ms = 1500): Promise<void> {
  await page.route(path, async (route) => {
    const response = await route.fetch();
    await page.waitForTimeout(ms);
    await route.fulfill({ response });
  });
}

/** The failures of the live read `op` reach the page `ms` late, after those of every other read: the parts of a screen hear
 *  that its record is gone before the screen does. Before the page opens. */
export async function holdLiveFailures(page: Page, op: string, ms = 1000): Promise<void> {
  await page.addInitScript(
    ({ op, ms }) => {
      const held = new Set<string>();
      const follow = (subs: { id: string; op: string }[]) => subs.filter((sub) => sub.op === op).forEach((sub) => held.add(sub.id));
      const late = (frame: string) => /^event: error$/m.test(frame) && [...held].some((id) => frame.includes(`"${id}"`));
      const plain = window.fetch.bind(window);
      window.fetch = async (input, init) => {
        const url = new URL(input instanceof Request ? input.url : input, location.href);
        if (url.pathname !== '/api/live') return plain(input, init);
        const asked = url.searchParams.get('s');
        if (asked === null) {
          follow((JSON.parse(String(init?.body)) as { add: { id: string; op: string }[] }).add);
          return plain(input, init);
        }
        follow(JSON.parse(atob(asked.replace(/-/g, '+').replace(/_/g, '/'))) as { id: string; op: string }[]);
        const response = await plain(input, init);
        let rest = '';
        const frames = new TransformStream<string, string>({
          transform(chunk, out) {
            const parts = (rest + chunk).split('\n\n');
            rest = parts.pop() ?? '';
            for (const frame of parts) {
              if (late(frame)) setTimeout(() => out.enqueue(`${frame}\n\n`), ms);
              else out.enqueue(`${frame}\n\n`);
            }
          },
        });
        const body = response.body?.pipeThrough(new TextDecoderStream()).pipeThrough(frames).pipeThrough(new TextEncoderStream());
        return new Response(body, { status: response.status, headers: response.headers });
      };
    },
    { op, ms },
  );
}

/** From now on, whether the page painted `selector` or showed text matching `text`, even for a moment. */
export async function saidMeanwhile(page: Page, sign: { selector?: string; text?: string }): Promise<() => Promise<boolean>> {
  await page.evaluate(({ selector, text }) => {
    const flag = window as unknown as { saidMeanwhile?: boolean };
    flag.saidMeanwhile = false;
    const look = () => {
      if ((selector && document.querySelector(selector)) || (text && new RegExp(text).test(document.body.innerText))) flag.saidMeanwhile = true;
    };
    new MutationObserver(look).observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });
  }, sign);
  return () => page.evaluate(() => (window as unknown as { saidMeanwhile?: boolean }).saidMeanwhile === true);
}
