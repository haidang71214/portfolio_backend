import { describeError } from '@common/utils/lib/describe-error';

describe('describeError', () => {
  it('drops the message of Prisma errors, which holds the query values', () => {
    const error = Object.assign(new Error('data: { pass: "$2b$10$hash" }'), {
      name: 'PrismaClientValidationError',
    });
    expect(JSON.stringify(describeError(error))).not.toContain('hash');
  });

  it('hides emails and keeps the code', () => {
    const error = Object.assign(new Error('Rejected a@b.io'), { code: 'EENV' });
    expect(describeError(error)).toMatchObject({
      message: 'Rejected [email]',
      code: 'EENV',
    });
  });
});
