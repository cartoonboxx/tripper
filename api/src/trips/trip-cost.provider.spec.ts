import { ConfigService } from '@nestjs/config';
import { TripCostProvider } from './trip-cost.provider.js';
import type { CostInput } from './trip-cost.provider.js';
const input: CostInput = {
  trip: { country: 'Italy', name: 'Trip' },
  day: '2027-01-01',
  events: [
    {
      id: 'event-1',
      title: 'Walk',
      startDate: '2027-01-01',
      startTime: '10:00',
      endDate: '2027-01-01',
      endTime: '11:00',
      description: '',
      place: null,
    },
  ],
};
const provider = () =>
  new TripCostProvider(
    new ConfigService({
      CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32),
      CLOUDFLARE_AI_API_TOKEN: 'test-token',
    }),
  );
afterEach(() => vi.unstubAllGlobals());
describe('Trip cost provider', () => {
  it('handles an empty day without an external request', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    await expect(provider().estimate({ ...input, events: [] })).resolves.toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('returns 503 when configuration is absent', async () => {
    await expect(
      new TripCostProvider(
        new ConfigService({ CLOUDFLARE_ACCOUNT_ID: '', CLOUDFLARE_AI_API_TOKEN: '' }),
      ).estimate(input),
    ).rejects.toMatchObject({ status: 503 });
  });
  it('normalizes valid amounts without using floating point', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: true,
            result: {
              response: JSON.stringify({
                costs: [{ eventId: 'event-1', amount: '999999999999.99' }],
              }),
            },
          }),
        ),
      ),
    );
    await expect(provider().estimate(input)).resolves.toEqual([
      { eventId: 'event-1', amount: '999999999999.99' },
    ]);
  });
  it.each([
    [],
    [{ eventId: 'foreign', amount: '1.00' }],
    [{ eventId: 'event-1', amount: '-1.00' }],
    [{ eventId: 'event-1', amount: 'NaN' }],
    [{ eventId: 'event-1', amount: '1000000000000.00' }],
    [{ eventId: 'event-1', amount: 12.3 }],
    [
      { eventId: 'event-1', amount: '1.00' },
      { eventId: 'event-1', amount: '1.00' },
    ],
  ])('rejects invalid provider costs: %j', async (...costs) => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ success: true, result: { response: { costs } } })),
        ),
    );
    await expect(provider().estimate(input)).rejects.toMatchObject({ status: 502 });
  });
  it.each([
    [401, 503],
    [429, 429],
    [500, 502],
  ])('maps upstream status %i to %i', async (upstream, status) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: upstream })));
    await expect(provider().estimate(input)).rejects.toMatchObject({ status });
  });
  it('sends a usable decimal pattern and requires one result per input event', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({
            success: true,
            result: { response: { costs: [{ eventId: 'event-1', amount: '0.00' }] } },
          }),
        ),
      );
    vi.stubGlobal('fetch', fetch);
    await provider().estimate(input);
    const payload = JSON.parse(fetch.mock.calls[0]![1].body);
    const schema = payload.response_format.json_schema.properties.costs;
    expect(schema.minItems).toBe(1);
    expect(schema.maxItems).toBe(1);
    expect(schema.items.properties.eventId.enum).toEqual(['event-1']);
    const pattern = new RegExp(schema.items.properties.amount.pattern);
    expect(pattern.test('0.00')).toBe(true);
    expect(pattern.test('123.45')).toBe(true);
    expect(pattern.test('123,45')).toBe(false);
  });
});
