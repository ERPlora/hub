// The three kinds of screenshot of the Google Play listing (phone, 7-inch and 10-inch tablet) and the rules Play sets
// for them (Play Console help, «Add preview assets to showcase your app»): PNG or JPEG without alpha, 9:16 or 16:9, the
// phone's sides from 320 to 3840 px and at least 1080 px to be promoted, the tablets' from 1080 to 7680 px. Each device
// is a CSS viewport and a pixel ratio, so the Hub lays itself out as on that screen and the picture has Play's pixels.
import { join } from 'node:path';

export type PlayDeviceKey = 'phone' | 'tablet-7' | 'tablet-10';

export interface PlayDevice {
  key: PlayDeviceKey;
  /** The CSS pixels the Hub lays itself out in: upright for the phone, lying down for the tablets (as at a counter). */
  viewport: { width: number; height: number };
  /** Device pixels per CSS pixel. */
  scale: number;
}

export const PLAY_DEVICES: readonly PlayDevice[] = [
  { key: 'phone', viewport: { width: 432, height: 768 }, scale: 2.5 },
  { key: 'tablet-7', viewport: { width: 960, height: 540 }, scale: 2 },
  { key: 'tablet-10', viewport: { width: 1280, height: 720 }, scale: 2 },
];

const SIDES: Record<PlayDeviceKey, { min: number; max: number }> = {
  phone: { min: 1080, max: 3840 },
  'tablet-7': { min: 1080, max: 7680 },
  'tablet-10': { min: 1080, max: 7680 },
};

/** The picture's size in pixels. */
export function pixelsOf(device: PlayDevice): { width: number; height: number } {
  return { width: Math.round(device.viewport.width * device.scale), height: Math.round(device.viewport.height * device.scale) };
}

/** What the device's picture breaks of Play's rules, or null when it keeps them all. */
export function playRuleBroken(device: PlayDevice): string | null {
  const { width, height } = pixelsOf(device);
  const short = Math.min(width, height);
  const long = Math.max(width, height);
  if (long * 9 !== short * 16) return `${width}×${height} is neither 9:16 nor 16:9`;
  const sides = SIDES[device.key];
  if (short < sides.min) return `${width}×${height}: its short side is under ${sides.min} px`;
  if (long > sides.max) return `${width}×${height}: its long side passes ${sides.max} px`;
  return null;
}

/** The user agent of the installed app's Android WebView: the `ERPloraApp/<version>` token is how the Hub tells it is
 *  inside the app (`@erplora/ui` shell/surface.ts) and leaves out what only the web shows, such as buying a plan. */
export function appUserAgent(device: PlayDevice, chrome: string): string {
  const mobile = device.key === 'phone' ? ' Mobile' : '';
  return `Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chrome}${mobile} Safari/537.36 ERPloraApp/1.0.0`;
}

/** `<dir>/<lang>/<device>/<NN>-<slug>.png`. */
export function shotFile(dir: string, lang: string, device: PlayDevice, position: number, slug: string): string {
  return join(dir, lang, device.key, `${String(position).padStart(2, '0')}-${slug}.png`);
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** The size of a PNG and whether it carries alpha (grey or colour with alpha), from its IHDR. */
export function pngFacts(png: Buffer): { width: number; height: number; alpha: boolean } {
  if (png.length < 26 || !png.subarray(0, 8).equals(PNG_SIGNATURE)) throw new Error('This picture is not a PNG');
  const colourType = png.readUInt8(25);
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20), alpha: colourType === 4 || colourType === 6 };
}
