import { RequestMethod, type Type } from '@nestjs/common';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { MetadataKeys } from '@common/constant/index';
import { Permissons } from '@common/decorators/index';
import { AppModule } from '../app.module';

// Both ship as ES modules that Jest cannot read. No request is made here
jest.mock('jwks-rsa', () => ({ JwksClient: jest.fn() }));
jest.mock('uuid', () => ({ v4: jest.fn() }));

/** Pages a visitor may open without an account. Add to this list on purpose only */
const PUBLIC_ROUTES = [
  'GET /',
  'GET /health',
  'GET /builder/p/:slug',
  'GET /economics/achievements/:id',
  'GET /economics/achievements/user/:userId',
  'GET /economics/research/:id',
  'GET /economics/research/user/:userId',
  'GET /journalist/articles/:id',
  'GET /journalist/articles/user/:userId',
  'GET /domains/ask',
  'GET /domains/page/:host',
  'GET /site/address',
  'GET /site/festivals',
  'GET /profile/:id',
  'GET /profile/certificate/:userId',
  'GET /profile/certificate/detail/:id',
  'GET /profile/experience/:userId',
  'GET /profile/experience/detail/:id',
  'GET /profile/skill/:userId',
  'GET /technology/project/:id',
  'GET /technology/project/user/:userId',
  'GET /technology/techStack',
  'GET /technology/techStack/:id',
  'GET /templates',
  'GET /templates/:id',
  'POST /auth/extend-token',
  'POST /auth/forgotPass',
  'POST /auth/login',
  'POST /auth/register',
  'POST /auth/reset-pass',
  'POST /stats/p/:slug/read',
  'POST /stats/p/:slug/visit',
];

const ADMIN_ONLY = [
  /\/(manage|manager|admin)\//,
  /^(POST|PATCH|DELETE) \/templates/,
  /^GET \/profile$/,
  /^(GET|POST) \/users/,
  /^PATCH \/users\/:id$/,
];

function controllersOf(
  module: unknown,
  seen = new Set<unknown>(),
): Type<object>[] {
  if (typeof module !== 'function' || seen.has(module)) return [];
  seen.add(module);
  const read = (key: string) =>
    (Reflect.getMetadata(key, module) ?? []) as unknown[];
  return [
    ...(read(MODULE_METADATA.CONTROLLERS) as Type<object>[]),
    ...read(MODULE_METADATA.IMPORTS).flatMap((item) =>
      controllersOf(item, seen),
    ),
  ];
}

const routes = controllersOf(AppModule).flatMap((controller) => {
  const methods = controller.prototype as Record<string, object>;
  const base = Reflect.getMetadata('path', controller) as string;
  return Object.getOwnPropertyNames(methods).flatMap((name) => {
    if (name === 'constructor') return [];
    const handler = methods[name];
    const path = Reflect.getMetadata('path', handler) as string | undefined;
    if (path === undefined) return [];
    const verb =
      RequestMethod[Reflect.getMetadata('method', handler) as number];
    const url = `/${base}/${path}`.replace(/\/+/g, '/').replace(/(.)\/$/, '$1');
    const access = Reflect.getMetadata(MetadataKeys.SECURED, handler) as
      | { secured?: boolean }
      | undefined;
    const permissions = Reflect.getMetadata(Permissons.KEY, handler) as
      | string[]
      | undefined;
    return [
      {
        name: `${verb} ${url}`,
        secured: access?.secured === true,
        needsPermission: (permissions?.length ?? 0) > 0,
      },
    ];
  });
});

describe('who may call each route', () => {
  it('finds the routes', () => {
    expect(routes.length).toBeGreaterThan(70);
  });

  it('asks for a login everywhere except on the public list', () => {
    const open = routes.filter((route) => !route.secured);
    expect(open.map((route) => route.name).sort()).toEqual(
      [...PUBLIC_ROUTES].sort(),
    );
  });

  it('asks for a permission on every admin route', () => {
    const admin = routes.filter((route) =>
      ADMIN_ONLY.some((rule) => rule.test(route.name)),
    );
    expect(admin.length).toBeGreaterThan(20);
    expect(admin.filter((route) => !route.needsPermission)).toEqual([]);
  });

  // The permission guard reads the user that the login guard puts in place
  it('never asks for a permission without a login', () => {
    const broken = routes.filter(
      (route) => route.needsPermission && !route.secured,
    );
    expect(broken).toEqual([]);
  });
});
