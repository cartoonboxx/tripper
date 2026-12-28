import {
  FileTypeValidator,
  Injectable,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

export const MAX_PHOTO_SIZE = 50 * 1024 * 1024;
export const photosDirectory = () => resolve(process.env.PHOTOS_DIRECTORY ?? 'uploads/photos');
export interface UploadedPhoto {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

@Injectable()
export class MediaService {
  async upload(file?: UploadedPhoto) {
    if (!file || file.buffer.length === 0) {
      throw new UnprocessableEntityException('Выберите фотографию');
    }
    if (file.buffer.length > MAX_PHOTO_SIZE) {
      throw new UnprocessableEntityException('Максимальный размер фотографии — 50 МБ');
    }
    const validator = new FileTypeValidator({
      fileType: /^image\/(jpeg|png|webp)$/,
      overrideMimeType: true,
    });
    if (!(await validator.isValid(file))) {
      throw new UnprocessableEntityException('Допустимы фотографии JPEG, PNG и WebP');
    }
    const photo = await this.optimizePhoto(file);
    const filename = `${randomUUID()}.webp`;
    const directory = photosDirectory();
    await mkdir(directory, { recursive: true });
    await writeFile(resolve(directory, filename), photo, { flag: 'wx' });
    return { data: { photo: `/photos/${filename}` } };
  }

  private optimizePhoto(file: UploadedPhoto): Promise<Buffer> {
    const decoder = { 'image/jpeg': 'mjpeg', 'image/png': 'png', 'image/webp': 'webp' }[
      file.mimetype
    ];
    if (!decoder) throw new UnprocessableEntityException('Неизвестный формат фотографии');
    const args = [
      '-v',
      'error',
      '-xerror',
      '-filter_threads',
      '1',
      '-f',
      'image2pipe',
      '-c:v',
      decoder,
      '-threads',
      '1',
      '-max_pixels',
      '67108864',
      '-i',
      'pipe:0',
      '-frames:v',
      '1',
      '-vf',
      "scale='min(iw,2560)':'min(ih,2560)':force_original_aspect_ratio=decrease:flags=lanczos",
      '-c:v',
      'libwebp',
      '-quality',
      '85',
      '-compression_level',
      '5',
      '-f',
      'image2pipe',
      'pipe:1',
    ];
    return new Promise((resolve, reject) => {
      const processPhoto = execFile(
        process.env.FFMPEG_PATH || 'ffmpeg',
        args,
        { encoding: 'buffer', timeout: 30000, killSignal: 'SIGKILL', maxBuffer: 32 * 1024 * 1024 },
        (error, output, stderr) => {
          if (
            error &&
            (typeof error.code !== 'number' || error.killed || stderr.includes('Unknown encoder'))
          ) {
            reject(new ServiceUnavailableException('Обработка фотографий временно недоступна'));
          } else if (error || !output.length) {
            reject(new UnprocessableEntityException('Не удалось обработать фотографию'));
          } else {
            resolve(output);
          }
        },
      );
      // FFmpeg can close the pipe early when the input is invalid.
      processPhoto.stdin?.on('error', (error: NodeJS.ErrnoException) => {
        if (error.code !== 'EPIPE') reject(error);
      });
      processPhoto.stdin?.end(file.buffer);
    });
  }
}
