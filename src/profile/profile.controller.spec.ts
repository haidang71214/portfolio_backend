import { ProfileController } from './profile.controller';

const certificate = {
  id: 'c1',
  name: 'IELTS',
  user_id: 'u1',
  credential_id: 'X-1',
};
const service = {
  findOne: () =>
    Promise.resolve({
      user_id: 'u1',
      user: { username: 'A', email: 'a@x.io' },
    }),
  getCertificateUser: () => Promise.resolve([certificate]),
  getDetailCertificate: () => Promise.resolve(certificate),
};
const controller = new ProfileController(service as any, {} as any);
const read = async (viewer?: any) =>
  JSON.stringify([
    await controller.findOne('u1', viewer),
    await controller.getUserCert('u1', viewer),
    await controller.getDetailCertificate('c1', viewer),
  ]);

describe('ProfileController', () => {
  it.each([undefined, { userId: 'u2', user: { role: 'user' } }])(
    'hides the email and certificate numbers from visitors',
    async (viewer) => {
      const seen = await read(viewer);
      expect(seen).toContain('IELTS');
      expect(seen).not.toMatch(/a@x\.io|X-1/);
    },
  );

  it('shows them to the owner', async () => {
    const seen = await read({ userId: 'u1' });
    expect(seen).toMatch(/a@x\.io.*X-1.*X-1/);
  });
});
