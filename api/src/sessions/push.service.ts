import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { sendNotification, type PushSubscription } from 'web-push';

@Injectable()
export class PushService implements OnModuleInit, OnModuleDestroy {
  constructor(private readonly db: DataSource) {}
  private timer?: NodeJS.Timeout;
  private readonly logger = new Logger(PushService.name);
  private readonly vapidDetails = {
    publicKey: process.env.VAPID_PUBLIC_KEY ?? '',
    privateKey: process.env.VAPID_PRIVATE_KEY ?? '',
    subject: process.env.VAPID_SUBJECT ?? '',
  };

  get publicKey() {
    if (!this.vapidDetails.privateKey || !this.vapidDetails.subject) return '';
    return this.vapidDetails.publicKey;
  }

  onModuleInit() {
    if (!this.publicKey || process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => this.run(), 15 * 60 * 1000);
    this.run();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  private run() {
    void this.remind().catch(() =>
      this.logger.error('Не удалось проверить напоминания о поездках'),
    );
  }

  async remind() {
    // Claim each session once per UTC day across API replicas.
    const rows = await this.db.query<{ id: string; subscription: PushSubscription }[]>(`
      WITH due AS (
        UPDATE sessions s SET push_sent_on = (now() AT TIME ZONE 'UTC')::date
        WHERE push_subscription IS NOT NULL AND revoked_at IS NULL AND expires_at > now()
          AND push_sent_on IS DISTINCT FROM (now() AT TIME ZONE 'UTC')::date
          AND (now() AT TIME ZONE 'UTC')::time >= time '09:00'
          AND EXISTS (
            SELECT 1 FROM trip_members m JOIN trips t ON t.id = m.trip_id
            WHERE m.user_id = s.user_id AND NOT t.archived
              AND t.start_date = (now() AT TIME ZONE 'UTC')::date + 1
          )
        RETURNING id, push_subscription AS subscription
      ) SELECT * FROM due
    `);
    for (const row of rows) {
      try {
        await sendNotification(row.subscription, 'trip', {
          vapidDetails: this.vapidDetails,
          TTL: 3600,
          timeout: 10000,
        });
      } catch (error) {
        let expired = false;
        if (error instanceof Error && 'statusCode' in error) {
          expired = error.statusCode === 410 || error.statusCode === 404;
        }
        await this.db.query(
          `UPDATE sessions SET push_sent_on = NULL,
          push_subscription = CASE WHEN $2 THEN NULL ELSE push_subscription END
          WHERE id = $1 AND push_subscription->>'endpoint' = $3`,
          [row.id, expired, row.subscription.endpoint],
        );
        if (!expired) this.logger.warn('Не удалось отправить напоминание о поездке');
      }
    }
  }
}
