/** `figure` with its «≈» while it is estimated, both on one line: a figure waits for its weight in a product sold by weight. */
export const about = (figure: string, estimated: boolean): string => (estimated ? `≈\u00A0${figure}` : figure);
