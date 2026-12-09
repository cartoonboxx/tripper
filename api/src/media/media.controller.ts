import { Body, Controller, Post, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { MediaService, MAX_PHOTO_SIZE } from './media.service.js';
import type { UploadedPhoto } from './media.service.js';
import { SessionGuard } from '../sessions/session.guard.js';
import { CsrfGuard } from '../sessions/scrf.guard.js';
import { CreateMediaDto } from './dto/create-media.dto.js';

@Controller('media')
@UseGuards(SessionGuard, CsrfGuard)
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_PHOTO_SIZE, files: 1, fields: 0 } }),
  )
  upload(@UploadedFile() file: UploadedPhoto | undefined, @Body() _body: CreateMediaDto) {
    return this.mediaService.upload(file);
  }
}
