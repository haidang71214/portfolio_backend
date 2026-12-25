import { BadRequestException } from '@nestjs/common';
import { domainToASCII } from 'node:url';

const LABEL = '[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?';
const HOST = new RegExp(`^(?:${LABEL}\\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$`);
// Names that never belong to one person on the internet
const LOCAL = /\.(localhost|local|internal|invalid|example|onion|arpa)$/;

export const VERIFY_LABEL = '_denden';
export const verifyText = (token: string) => `denden-verify=${token}`;

/** Turns what people paste, a link or a name with accents, into a plain host. */
export function parseHost(input: string): string {
  const name = input
    .trim()
    .replace(/^[a-z]+:\/\//i, '')
    .replace(/[/?#:].*$/, '')
    .replace(/\.$/, '');
  const host = domainToASCII(name);
  if (!HOST.test(host) || host.length > 180 || LOCAL.test(host)) {
    throw new BadRequestException(
      'Tên miền chưa đúng, bạn gõ như tenban.com hoặc portfolio.tenban.com nhé',
    );
  }
  return host;
}

/** Whoever proves example.com also controls www.example.com, not the other way round. */
export const hostsToTry = (host: string) =>
  host.startsWith('www.') ? [host, host.slice(4)] : [host];

export const isInside = (host: string, parent: string) =>
  host === parent || host.endsWith(`.${parent}`);
