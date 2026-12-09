import { FileTypeValidator, Injectable, UnprocessableEntityException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

export const MAX_PHOTO_SIZE = 10 * 1024 * 1024;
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
      throw new UnprocessableEntityException('Максимальный размер фотографии — 10 МБ');
    }
    const validator = new FileTypeValidator({
      fileType: /^image\/(jpeg|png|webp)$/,
      overrideMimeType: true,
    });
    if (!(await validator.isValid(file))) {
      throw new UnprocessableEntityException('Допустимы фотографии JPEG, PNG и WebP');
    }
    const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[
      file.mimetype
    ];
    const filename = `${randomUUID()}.${extension}`;
    const directory = photosDirectory();
    await mkdir(directory, { recursive: true });
    await writeFile(resolve(directory, filename), file.buffer, { flag: 'wx' });
    return { data: { photo: `/photos/${filename}` } };
  }
}
