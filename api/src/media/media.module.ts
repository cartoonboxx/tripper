import { SessionsModule } from '../sessions/sessions.module.js';
import { Module } from '@nestjs/common';
import { MediaService } from './media.service.js';
import { MediaController } from './media.controller.js';

@Module({
  imports: [SessionsModule],
  controllers: [MediaController],
  providers: [MediaService],
})
export class MediaModule {}
