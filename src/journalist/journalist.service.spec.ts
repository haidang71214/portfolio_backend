import { Test, TestingModule } from '@nestjs/testing';
import { JournalistService } from './journalist.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

describe('JournalistService', () => {
  let service: JournalistService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JournalistService,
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

    service = module.get<JournalistService>(JournalistService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
