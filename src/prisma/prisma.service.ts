import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

const SLOW_QUERY_MS = Number(process.env.SLOW_QUERY_MS) || 300;

@Injectable()
export class PrismaService
  extends PrismaClient<Prisma.PrismaClientOptions, 'query'>
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    const adapter = new PrismaMariaDb({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT) || 8888,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      allowPublicKeyRetrieval: true,
    });

    super({ adapter, log: [{ emit: 'event', level: 'query' }] });

    this.$on('query', ({ query, duration }) => {
      if (duration < SLOW_QUERY_MS) return;
      // The query text has placeholders; its values are left out on purpose
      this.logger.warn({
        slowQuery: query.slice(0, 500),
        durationMs: Math.round(duration),
      });
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
