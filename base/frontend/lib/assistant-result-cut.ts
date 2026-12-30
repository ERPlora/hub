// What an operation answered, cut to what the assistant's model is told at once when it works from the browser, as the
// server cuts it in the other mode (`within` of live.assistant): always data, never a JSON text broken in the middle.

/** The most characters of JSON a result takes. */
export const MAX_RESULT_CHARS = 16_000;

type Answer = Record<string, unknown>;

const size = (value: unknown): number => JSON.stringify(value)?.length ?? 0;

/** `write(kept)` for the largest `kept` from 1 to `most` that fits; none, undefined. It grows with `kept`. */
function mostThatFits(write: (kept: number) => Answer, most: number): Answer | undefined {
  let best: Answer | undefined;
  let [low, high] = [1, most];
  while (low <= high) {
    const kept = Math.floor((low + high) / 2);
    const written = write(kept);
    if (size(written) <= MAX_RESULT_CHARS) {
      best = written;
      low = kept + 1;
    } else high = kept - 1;
  }
  return best;
}

function longestList(answer: Answer): [key: string, rows: unknown[]] | undefined {
  const lists = Object.entries(answer).filter((entry): entry is [string, unknown[]] => Array.isArray(entry[1]));
  return lists.sort(([, one], [, other]) => size(other) - size(one))[0];
}

/** The first whole rows of the longest list of `answer`, saying how many there were and how to read on. */
function firstRows(answer: Answer, input: Answer): Answer | undefined {
  const longest = longestList(answer);
  if (!longest) return undefined;
  const [key, rows] = longest;
  const skipped = [answer.offset, input.offset].find((said) => typeof said === 'number') ?? 0;
  return mostThatFits((kept) => {
    const shown = `Only the first ${kept} of the ${rows.length} ${key} fit here`;
    const cut = `${shown}: call again with offset ${skipped + kept} and a smaller limit to read the next ones or, if it takes no offset, narrow the request.`;
    return { ...answer, [key]: rows.slice(0, kept), cut };
  }, rows.length - 1);
}

function firstCharacters(result: unknown): Answer | undefined {
  const written = JSON.stringify(result);
  return mostThatFits(
    (kept) => ({ cut: `Only the first ${kept} of the ${written.length} characters of the answer fit here: narrow the request.`, answer: written.slice(0, kept) }),
    written.length,
  );
}

/** `result`, what an operation answered to `input`: itself while it fits; else its longest list cut or, with none to cut,
 *  its first characters as a text. */
export function cutResult(result: unknown, input: Answer): unknown {
  if (size(result) <= MAX_RESULT_CHARS) return result;
  return (Array.isArray(result) ? undefined : firstRows(Object(result) as Answer, input)) ?? firstCharacters(result);
}
