// @vitest-environment node
import { deflateSync } from 'node:zlib';

import { describe, expect, it } from 'vitest';

import { appUserAgent, PLAY_DEVICES, playRuleBroken, pixelsOf, pngFacts, shotFile } from './play-store-devices';

const byKey = (key: string) => {
  const device = PLAY_DEVICES.find((d) => d.key === key);
  if (!device) throw new Error(`no device ${key}`);
  return device;
};

describe('PLAY_DEVICES, the three kinds of screenshot Google Play asks for', () => {
  it('has a phone, a 7-inch tablet and a 10-inch tablet, in that order', () => {
    expect(PLAY_DEVICES.map((d) => d.key)).toEqual(['phone', 'tablet-7', 'tablet-10']);
  });

  it('takes the phone upright at 1080 × 1920 and the tablets lying down at 16:9', () => {
    expect(pixelsOf(byKey('phone'))).toEqual({ width: 1080, height: 1920 });
    expect(pixelsOf(byKey('tablet-7'))).toEqual({ width: 1920, height: 1080 });
    expect(pixelsOf(byKey('tablet-10'))).toEqual({ width: 2560, height: 1440 });
  });

  it('keeps every device within the rules of Play', () => {
    for (const device of PLAY_DEVICES) expect(playRuleBroken(device), device.key).toBeNull();
  });
});

describe('playRuleBroken', () => {
  const phone = byKey('phone');
  const tablet = byKey('tablet-10');

  it('refuses a picture that is neither 9:16 nor 16:9', () => {
    expect(playRuleBroken({ ...tablet, viewport: { width: 1280, height: 800 } })).toMatch(/16:9/);
  });

  it('refuses a phone picture whose short side is under 1080 px, which Play does not promote', () => {
    expect(playRuleBroken({ ...phone, scale: 2 })).toMatch(/1080/);
  });

  it('refuses a tablet picture whose short side is under 1080 px', () => {
    expect(playRuleBroken({ ...tablet, scale: 1 })).toMatch(/1080/);
  });

  it('refuses a phone picture whose long side passes 3840 px', () => {
    expect(playRuleBroken({ ...phone, scale: 6 })).toMatch(/3840/);
  });

  it('refuses a tablet picture whose long side passes 7680 px', () => {
    expect(playRuleBroken({ ...tablet, scale: 7 })).toMatch(/7680/);
  });
});

describe('appUserAgent', () => {
  const app = /\bERPloraApp\/\S+/;

  it('says it is the installed app on Android, so the Hub paints its in-app rules', () => {
    for (const device of PLAY_DEVICES) {
      const agent = appUserAgent(device, '131.0.6778.85');
      expect(agent, device.key).toMatch(app);
      expect(agent, device.key).toMatch(/Android/);
      expect(agent, device.key).toContain('Chrome/131.0.6778.85');
    }
  });

  it('calls only the phone «Mobile», as Chrome does on Android', () => {
    expect(appUserAgent(byKey('phone'), '131.0')).toMatch(/ Mobile /);
    expect(appUserAgent(byKey('tablet-7'), '131.0')).not.toMatch(/Mobile/);
    expect(appUserAgent(byKey('tablet-10'), '131.0')).not.toMatch(/Mobile/);
  });
});

describe('shotFile', () => {
  it('names each picture by language, device, two-digit position and slug', () => {
    expect(shotFile('/out', 'es', byKey('tablet-7'), 3, 'kitchen')).toBe('/out/es/tablet-7/03-kitchen.png');
    expect(shotFile('/out', 'en', byKey('phone'), 12, 'home')).toBe('/out/en/phone/12-home.png');
  });
});

/** A PNG of `width` × `height` whose IHDR says `colourType` (2: RGB; 6: RGB with alpha), with one blank IDAT. */
function png(width: number, height: number, colourType: number): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    return Buffer.concat([length, Buffer.from(type, 'ascii'), data, Buffer.alloc(4)]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.writeUInt8(8, 8);
  header.writeUInt8(colourType, 9);
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', deflateSync(Buffer.alloc(1))), chunk('IEND', Buffer.alloc(0))]);
}

describe('pngFacts', () => {
  it('reads the size of a PNG and that it has no alpha', () => {
    expect(pngFacts(png(1920, 1080, 2))).toEqual({ width: 1920, height: 1080, alpha: false });
  });

  it('tells a PNG with alpha, which Play refuses', () => {
    expect(pngFacts(png(1080, 1920, 6)).alpha).toBe(true);
  });

  it('refuses what is not a PNG', () => {
    expect(() => pngFacts(Buffer.from('GIF89a'))).toThrow(/not a PNG/);
  });
});
