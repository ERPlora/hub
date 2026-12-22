// Whether a screen said something at any moment while a test drove it, also a notice painted and taken away again
// between two looks: a record removed from its own screen races the live notice that it is gone.

/** From now on, whether `said` turned true; each call looks once more and answers for everything seen so far. */
export function saidMeanwhile(said: () => boolean, root: Node = document.body): () => boolean {
  let seen = false;
  const look = (): void => {
    seen ||= said();
  };
  new MutationObserver(look).observe(root, { childList: true, subtree: true, attributes: true, characterData: true });
  return () => {
    look();
    return seen;
  };
}
