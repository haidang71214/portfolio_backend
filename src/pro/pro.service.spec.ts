import { Prisma } from '@prisma/client';
import { hostsToTry, parseHost, verifyText } from './host';
import { isPro, servedDomain } from './plan';
import { ProService } from './pro.service';

interface Row {
  page_id: string;
  host: string;
  token: string;
  verified_host: string | null;
}

describe('parseHost', () => {
  it.each([
    ['https://Linh.com/abc?x=1', 'linh.com'],
    ['  portfolio.linh.com. ', 'portfolio.linh.com'],
    ['www.linh.com:8080', 'www.linh.com'],
    ['mỹlinh.vn', 'xn--mlinh-mh2b.vn'],
  ])('reads %s', (input, host) => {
    expect(parseHost(input)).toBe(host);
  });

  it.each([
    'linh',
    'localhost',
    'a.localhost',
    '127.0.0.1',
    '[::1]',
    '-a.com',
    'a..com',
    'nas.local',
    'linh.com" onload="x',
    '',
  ])('refuses %s', (input) => {
    expect(() => parseHost(input)).toThrow('Tên miền chưa đúng');
  });
});

it('ends the plan and its domain by date', () => {
  const past = new Date(Date.now() - 1000);
  const later = new Date(Date.now() + 60_000);
  expect([isPro(null), isPro(past), isPro(later)]).toEqual([
    false,
    false,
    true,
  ]);
  expect(servedDomain({ verified_host: 'a.com' }, past)).toBeNull();
  expect(servedDomain({ verified_host: 'a.com' }, later)).toBe('a.com');
  expect(hostsToTry('www.a.com')).toEqual(['www.a.com', 'a.com']);
  expect(hostsToTry('a.com')).toEqual(['a.com']);
});

describe('ProService', () => {
  const later = new Date(Date.now() + 60_000);
  let rows: Row[];
  let plans: Record<string, Date | null>;
  let records: Record<string, string[]>;

  // User "a" owns page "a", and so on
  const claims = {
    findUnique: ({ where }: { where: { verified_host: string } }) =>
      Promise.resolve(
        rows.find((row) => row.verified_host === where.verified_host) ?? null,
      ),
    upsert: (input: { where: { page_id: string }; create: Row }) => {
      rows = rows.filter((row) => row.page_id !== input.where.page_id);
      rows.push({ ...input.create });
      return Promise.resolve();
    },
    update: ({ where, data }: { where: { page_id: string }; data: Row }) => {
      const taken = rows.some(
        (row) => data.verified_host && row.verified_host === data.verified_host,
      );
      if (taken) {
        throw new Prisma.PrismaClientKnownRequestError('taken', {
          code: 'P2002',
          clientVersion: '7',
        });
      }
      Object.assign(rows.find((row) => row.page_id === where.page_id)!, data);
      return Promise.resolve();
    },
    findMany: ({ where }: { where: { verified_host: { in: string[] } } }) =>
      Promise.resolve(
        rows
          .filter(
            (row) =>
              where.verified_host.in.includes(row.verified_host ?? '') &&
              isPro(plans[row.page_id]),
          )
          .map((row) => ({ host: row.host, page: { slug: row.page_id } })),
      ),
  };
  const claimOf = (id: string) => rows.find((row) => row.page_id === id);
  const service = new ProService(
    {
      page_domains: claims,
      portfolio_pages: {
        findUnique: ({ where }: { where: { user_id: string } }) =>
          Promise.resolve({
            id: where.user_id,
            domain: claimOf(where.user_id) ?? null,
            user: { pro_until: plans[where.user_id] },
          }),
      },
      users: {
        findUnique: ({ where }: { where: { id: string } }) =>
          Promise.resolve({
            pro_until: plans[where.id],
            portfolio_page: { domain: claimOf(where.id) ?? null },
          }),
      },
    } as any,
    { getAddress: () => Promise.resolve('https://denden.vn') } as any,
    {
      txt: (name: string) => Promise.resolve(records[name] ?? []),
      addresses: () => Promise.resolve(['1.2.3.4']),
    } as any,
    {} as any,
  );
  const prove = (id: string) => {
    const { host, token } = claimOf(id)!;
    records[`_denden.${host}`] = ['other', verifyText(token)];
  };

  beforeEach(() => {
    rows = [];
    plans = { a: later, b: later, c: null };
    records = {};
  });

  it('opens a domain only after the record is there', async () => {
    await service.claim('a', 'linh.com');
    expect((await service.check('a')).domain?.verified).toBe(false);
    expect(await service.mayHaveCertificate('linh.com')).toBe(false);
    prove('a');
    expect((await service.check('a')).domain?.verified).toBe(true);
    expect(await service.find('www.linh.com')).toEqual({
      slug: 'a',
      host: 'linh.com',
    });
    expect(await service.find('x.linh.com')).toBeNull();
  });

  it('does not let a second person take a domain that is in use', async () => {
    await service.claim('a', 'linh.com');
    prove('a');
    await service.check('a');
    const proofOfA = records['_denden.linh.com'];
    await service.claim('b', 'linh.com');
    expect((await service.check('b')).domain?.verified).toBe(false);
    prove('b');
    records['_denden.linh.com'].push(...proofOfA);
    await expect(service.check('b')).rejects.toThrow('đang gắn với');
    expect((await service.find('linh.com'))?.slug).toBe('a');
  });

  it('hands a sold domain to its new owner', async () => {
    await service.claim('a', 'linh.com');
    prove('a');
    await service.check('a');
    await service.claim('b', 'linh.com');
    prove('b');
    await service.check('b');
    expect((await service.find('linh.com'))?.slug).toBe('b');
  });

  it('closes the domain when the plan ends', async () => {
    await service.claim('a', 'linh.com');
    prove('a');
    await service.check('a');
    plans.a = null;
    expect(await service.mayHaveCertificate('linh.com')).toBe(false);
  });

  it('keeps our own names and other plans out', async () => {
    await expect(service.claim('a', 'app.denden.vn')).rejects.toThrow(
      'của DenDen',
    );
    await expect(service.claim('c', 'linh.com')).rejects.toThrow('gói Pro');
    expect(await service.mayHaveCertificate('denden.vn')).toBe(true);
  });
});
