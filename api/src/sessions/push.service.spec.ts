import type { DataSource } from 'typeorm';
import { sendNotification } from 'web-push';
import { PushService } from './push.service.js';

vi.mock('web-push', () => ({ sendNotification: vi.fn() }));

describe('Trip reminders', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetAllMocks();
  });

  it('disables subscriptions without a private key', () => {
    vi.stubEnv('VAPID_PRIVATE_KEY', '');
    expect(new PushService({} as DataSource).publicKey).toBe('');
  });

  it('retires expired endpoints and retries temporary failures', async () => {
    vi.stubEnv('VAPID_PUBLIC_KEY', 'public');
    vi.stubEnv('VAPID_PRIVATE_KEY', 'private');
    vi.stubEnv('VAPID_SUBJECT', 'https://example.org');
    const query = vi
      .fn()
      .mockResolvedValueOnce(
        ['expired', 'busy', 'ok'].map((id) => ({ id, subscription: { endpoint: id } })),
      );
    const service = new PushService({ query } as unknown as DataSource);
    vi.mocked(sendNotification)
      .mockRejectedValueOnce(Object.assign(new Error(), { statusCode: 410 }))
      .mockRejectedValueOnce(Object.assign(new Error(), { statusCode: 503 }));
    await service.remind();
    expect(sendNotification).toHaveBeenCalledTimes(3);
    expect(query).toHaveBeenCalledTimes(3);
    expect(query.mock.calls[1][1]).toEqual(['expired', true, 'expired']);
    expect(query.mock.calls[2][1]).toEqual(['busy', false, 'busy']);
  });
});
