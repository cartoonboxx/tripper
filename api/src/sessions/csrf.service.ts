import { Injectable } from '@nestjs/common';
import { randomBytes, timingSafeEqual } from 'node:crypto';

interface CsrfEntry {
  token: string;
  expiresAt: number;
}

@Injectable()
export class CsrfService {
  readonly ttl = 60 * 60 * 1000;
  private readonly tokens = new Map<string, CsrfEntry>();

  revoke(cookieValue: unknown): void {
    if (typeof cookieValue === 'string') this.tokens.delete(cookieValue);
  }

  issue(): { token: string; cookieValue: string } {
    const now = Date.now();

    for (const [key, entry] of this.tokens) {
      if (entry.expiresAt <= now) {
        this.tokens.delete(key);
      }
    }

    const cookieValue = randomBytes(32).toString('hex');
    const token = randomBytes(32).toString('hex');

    this.tokens.set(cookieValue, {
      token,
      expiresAt: now + this.ttl,
    });

    return { token, cookieValue };
  }

  verify(cookieValue: unknown, token: unknown): boolean {
    if (
      typeof cookieValue !== 'string' ||
      typeof token !== 'string' ||
      !/^[a-f0-9]{64}$/.test(cookieValue) ||
      !/^[a-f0-9]{64}$/.test(token)
    ) {
      return false;
    }

    const entry = this.tokens.get(cookieValue);

    if (!entry) {
      return false;
    }

    if (entry.expiresAt <= Date.now()) {
      this.tokens.delete(cookieValue);
      return false;
    }

    return timingSafeEqual(Buffer.from(entry.token, 'hex'), Buffer.from(token, 'hex'));
  }
}
