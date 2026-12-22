import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Put,
  Req,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsDefined, Matches, MaxLength, ValidateNested } from 'class-validator';
import { DataSource } from 'typeorm';
import type { AuthenticatedRequest } from '../types/authenticated-request.js';
import { SessionsEntity } from './entities/session.entity.js';
import { SessionGuard } from './session.guard.js';
import { CsrfGuard } from './scrf.guard.js';
import { PushService } from './push.service.js';

class SubscriptionKeys {
  @Matches(/^[a-zA-Z0-9_-]{87}$/)
  p256dh!: string;

  @Matches(/^[a-zA-Z0-9_-]{22}$/)
  auth!: string;
}

export class SubscriptionDto {
  @MaxLength(2048)
  @Matches(
    /^https:\/\/(?:fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com)\/[A-Za-z0-9_:/%.=-]+$/,
  )
  endpoint!: string;

  @IsDefined()
  @ValidateNested()
  @Type(() => SubscriptionKeys)
  keys!: SubscriptionKeys;
}

@Controller('push')
@UseGuards(SessionGuard)
export class PushController {
  constructor(
    private readonly db: DataSource,
    private readonly push: PushService,
  ) {}

  @Get()
  async settings(@Req() req: AuthenticatedRequest) {
    const session = await this.db
      .getRepository(SessionsEntity)
      .findOneByOrFail({ id: req.session.id });
    return { publicKey: this.push.publicKey, subscribed: !!session.pushSubscription };
  }

  @Put()
  @UseGuards(CsrfGuard)
  @HttpCode(204)
  async subscribe(@Req() req: AuthenticatedRequest, @Body() dto: SubscriptionDto) {
    if (!this.push.publicKey) throw new ServiceUnavailableException();
    await this.db.getRepository(SessionsEntity).update(req.session.id, { pushSubscription: dto });
  }

  @Delete()
  @UseGuards(CsrfGuard)
  @HttpCode(204)
  async unsubscribe(@Req() req: AuthenticatedRequest) {
    await this.db.getRepository(SessionsEntity).update(req.session.id, { pushSubscription: null });
  }
}
