import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, basename } from 'node:path';
import { MediaService, MAX_PHOTO_SIZE } from './media.service.js';

export const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/l8AAAAASUVORK5CYII=',
  'base64',
);
let directory: string;
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'tripper-media-'));
  vi.stubEnv('PHOTOS_DIRECTORY', directory);
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(directory, { recursive: true, force: true });
});

describe('MediaService', () => {
  it('converts detected PNG and WebP files to unique WebP photos', async () => {
    const service = new MediaService();
    const result = await service.upload({ buffer: png, mimetype: 'text/plain', size: png.length });
    expect(result.data.photo).toMatch(/^\/photos\/[\da-f-]+\.webp$/);
    const webp = await readFile(join(directory, basename(result.data.photo)));
    expect(webp.toString('ascii', 0, 4)).toBe('RIFF');
    expect(webp.toString('ascii', 8, 12)).toBe('WEBP');
    const second = await service.upload({
      buffer: webp,
      mimetype: 'image/webp',
      size: webp.length,
    });
    expect(second.data.photo).not.toBe(result.data.photo);
  });
  it.each([
    undefined,
    { buffer: Buffer.alloc(0), mimetype: 'image/png', size: 0 },
    { buffer: Buffer.from('<svg></svg>'), mimetype: 'image/png', size: 11 },
  ])('rejects missing and invalid photos %j', async (file) => {
    await expect(new MediaService().upload(file)).rejects.toMatchObject({ status: 422 });
    expect(await readdir(directory)).toEqual([]);
  });
  it('does not store a file with a valid signature but missing image data', async () => {
    const buffer = png.subarray(0, 33);
    await expect(
      new MediaService().upload({ buffer, mimetype: 'image/png', size: buffer.length }),
    ).rejects.toMatchObject({ status: 422 });
    expect(await readdir(directory)).toEqual([]);
  });
  it('reports an unavailable encoder without saving the original', async () => {
    vi.stubEnv('FFMPEG_PATH', join(directory, 'missing-ffmpeg'));
    await expect(
      new MediaService().upload({ buffer: png, mimetype: 'image/png', size: png.length }),
    ).rejects.toMatchObject({ status: 503 });
    expect(await readdir(directory)).toEqual([]);
  });
  it('rejects oversized buffers', async () => {
    await expect(
      new MediaService().upload({
        buffer: Buffer.alloc(MAX_PHOTO_SIZE + 1),
        mimetype: 'image/png',
        size: 1,
      }),
    ).rejects.toMatchObject({ status: 422 });
  });
});
