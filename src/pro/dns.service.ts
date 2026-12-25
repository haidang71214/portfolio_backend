import { Injectable, Logger } from '@nestjs/common';
import { Resolver } from 'node:dns/promises';

const NOTHING_THERE = new Set(['ENODATA', 'ENOTFOUND', 'ENOTIMP']);

/** Asks public resolvers, whose answers are fresher than those of the machine. */
@Injectable()
export class DnsService {
  private readonly logger = new Logger(DnsService.name);
  private readonly resolver = new Resolver({ timeout: 3000, tries: 2 });

  constructor() {
    const servers = process.env.DOMAIN_DNS_SERVERS || '1.1.1.1,8.8.8.8';
    this.resolver.setServers(servers.split(',').map((item) => item.trim()));
  }

  async txt(name: string): Promise<string[]> {
    const records = await this.ask(() => this.resolver.resolveTxt(name));
    return records.map((parts) => parts.join(''));
  }

  /** Follows CNAME records to the final addresses. */
  addresses(name: string): Promise<string[]> {
    return this.ask(() => this.resolver.resolve4(name));
  }

  private async ask<T>(question: () => Promise<T[]>): Promise<T[]> {
    try {
      return await question();
    } catch (error) {
      const { code = '' } = error as NodeJS.ErrnoException;
      if (!NOTHING_THERE.has(code)) this.logger.warn(`DNS failed: ${code}`);
      return [];
    }
  }
}
