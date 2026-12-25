import { SiteService } from './site.service';

describe('SiteService', () => {
  let row: { value: object } | null = null;
  const service = new SiteService({
    site_settings: {
      findUnique: () => Promise.resolve(row),
      upsert: ({ update }: { update: { value: object } }) => {
        row = update;
        return Promise.resolve(row);
      },
    },
  } as any);
  const choice = { enabled: false, before: 0, days: 1 };

  it('keeps the other festivals when one changes', async () => {
    expect(await service.getFestivals()).toEqual({});
    await service.setFestival('tet-duong', choice);
    await service.setFestival('trung-thu', { ...choice, days: 2 });
    expect(await service.getFestivals()).toEqual({
      'tet-duong': choice,
      'trung-thu': { ...choice, days: 2 },
    });
  });

  it('refuses a festival it does not know', async () => {
    await expect(service.setFestival('__proto__', choice)).rejects.toThrow(
      'Không có dịp lễ này',
    );
  });

  it('keeps only the origin of the address and can clear it', async () => {
    expect(await service.setAddress('https://den.vn/trang?a=1')).toBe(
      'https://den.vn',
    );
    expect(await service.setAddress('')).toBe('');
  });
});
