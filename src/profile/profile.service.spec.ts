import { NotFoundException } from '@nestjs/common';
import { ProfileService } from './profile.service';

describe('ProfileService', () => {
  const cache = new Map<string, unknown>();
  const redis = {
    redis: { del: jest.fn((key: string) => cache.delete(key)) },
    getOrSet: async (key: string, _ttl: number, load: () => unknown) => {
      if (!cache.has(key)) cache.set(key, await load());
      return cache.get(key);
    },
  };
  let portfolio: Record<string, unknown>;
  const prisma = {
    theme_templates: { findFirst: jest.fn(), findUnique: jest.fn() },
    users: { findUnique: jest.fn() },
    user_portfolios: {
      findUnique: jest.fn(() => Promise.resolve({ ...portfolio })),
      update: jest.fn(({ data }) => {
        for (const [key, value] of Object.entries(data)) {
          if (value !== undefined) portfolio[key] = value;
        }
        return Promise.resolve({ ...portfolio });
      }),
    },
    skills: { findFirst: jest.fn(), delete: jest.fn() },
  };
  const service = new ProfileService(prisma as any, redis as any);

  beforeEach(() => {
    jest.clearAllMocks();
    cache.clear();
    portfolio = { id: 'p1', user_id: 'u1', title: 'Old', bio: 'Bio' };
    prisma.users.findUnique.mockResolvedValue({ major: 'it' });
    prisma.theme_templates.findFirst.mockResolvedValue({ id: 't1' });
  });

  it('serves the new portfolio right after an update', async () => {
    await service.findOne('u1');
    await service.upsertPortfolio('u1', {
      title: 'New',
      github: 'https://github.com/u1',
    });

    expect(await service.findOne('u1')).toMatchObject({
      title: 'New',
      bio: 'Bio',
      github: 'https://github.com/u1',
    });
  });

  it('clears a field when it is sent as an empty string', async () => {
    await service.upsertPortfolio('u1', { bio: '' });

    expect(portfolio).toMatchObject({ title: 'Old', bio: null });
  });

  it("does not delete another user's skill", async () => {
    prisma.skills.findFirst.mockResolvedValue(null);

    await expect(service.deleteSkill('s1', 'u2')).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.skills.delete).not.toHaveBeenCalled();
  });
});
