import { Test, TestingModule } from '@nestjs/testing';
import { EconomicsService } from './economics.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

describe('EconomicsService', () => {
  let service: EconomicsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EconomicsService,
        {
          provide: PrismaService,
          useValue: {},
        },
        {
          provide: RedisService,
          useValue: {
            redisMaster: {
              del: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    service = module.get<EconomicsService>(EconomicsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
