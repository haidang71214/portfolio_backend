import { StatsService } from './stats.service';
import { isBot, sourceOf, visitorMark, vnTime } from './visit';

const CHROME = 'Mozilla/5.0 (Windows NT 10.0) Chrome/140.0';
const guest = { ip: '203.0.113.7', userAgent: CHROME, userId: undefined };

describe('visitor numbers', () => {
  const page = {
    id: 'p1',
    user_id: 'owner',
    is_public: true,
    count_visits: true,
    user: { pro_until: null },
    published: {
      blocks: [{ id: 'a', type: 'hero', variant: 'cover', props: {} }],
    },
  };
  let keys: Map<string, string>;
  let rows: { day: string; kind: string; key: string; count: number }[];
  const upsert = jest.fn(({ create, update }) => {
    const row = rows.find(
      (r) => r.kind === create.kind && r.key === create.key,
    );
    if (row) row.count += update.count.increment;
    else rows.push({ ...create });
    return Promise.resolve();
  });
  const service = new StatsService(
    {
      portfolio_pages: { findUnique: () => Promise.resolve(page) },
      page_counts: { upsert, findMany: () => Promise.resolve(rows) },
    } as any,
    {
      redis: {
        get: (key: string) => Promise.resolve(keys.get(key) ?? null),
        set: (key: string, value: string) => {
          if (keys.has(key)) return Promise.resolve(null);
          keys.set(key, String(value));
          return Promise.resolve('OK');
        },
      },
    } as any,
  );
  const visit = (visitor: object = {}) =>
    service.visit('linh', { phone: true }, { ...guest, ...visitor });

  beforeEach(() => {
    keys = new Map();
    rows = [];
    page.count_visits = true;
  });

  it('counts a reload as the same visit and another person as a new one', async () => {
    await visit();
    await visit();
    await visit({ ip: '203.0.113.8' });
    const report = await service.report('owner', 7);
    expect(report.days.at(-1)).toMatchObject({ visits: 2, visitors: 2 });
    expect(report.days).toHaveLength(7);
  });

  it('leaves out the owner, bots and pages that do not count', async () => {
    expect(await visit({ userId: 'owner' })).toBe(false);
    expect(await visit({ userAgent: 'Googlebot/2.1' })).toBe(false);
    page.count_visits = false;
    expect(await visit()).toBe(false);
    expect(rows).toEqual([]);
  });

  it('keeps nothing that points at the visitor', async () => {
    await service.visit(
      'linh',
      { phone: false, from: 'https://www.facebook.com/an.nguyen?id=5' },
      guest,
    );
    expect(JSON.stringify(rows)).toContain('facebook.com');
    expect(JSON.stringify([rows, [...keys]])).not.toMatch(
      /203\.0|an\.nguyen|Chrome/,
    );
  });

  it('adds reading time only for blocks on the page, after a visit', async () => {
    const seconds = { a: 5000, b: 30, constructor: 9 };
    await service.read('linh', seconds, guest);
    expect(rows).toEqual([]);
    await visit();
    await service.read('linh', seconds, guest);
    const { sections } = await service.report('owner', 7);
    expect(sections).toEqual([
      { id: 'a', type: 'hero', variant: 'cover', title: '', seconds: 600 },
    ]);
  });

  it('works out the small parts', () => {
    expect(vnTime(Date.UTC(2026, 11, 31, 17, 5))).toEqual({
      day: '2027-01-01',
      hour: 0,
    });
    expect(isBot(undefined)).toBe(true);
    expect(isBot(CHROME)).toBe(false);
    expect(sourceOf('http://localhost:8080/templates', ['localhost'])).toBe('');
    expect(sourceOf('javascript:1', [])).toBe('');
    expect(visitorMark('a', '1', 'x')).not.toBe(visitorMark('b', '1', 'x'));
  });
});
