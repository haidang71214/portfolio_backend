import { NotFoundException } from '@nestjs/common';
import { safeError } from './safe-error';

const prisma = (code?: string) =>
  Object.assign(new Error('query with pass: "$2b$10$abc"'), {
    name: 'PrismaClientKnownRequestError',
    code,
  });

describe('safeError', () => {
  it('keeps messages written for people', () => {
    expect(safeError(new NotFoundException('Chưa có'))).toEqual({
      status: 404,
      message: 'Chưa có',
    });
  });

  it('turns a missing row into 404 and a duplicate into 409', () => {
    expect(safeError(prisma('P2025')).status).toBe(404);
    expect(safeError(prisma('P2002')).status).toBe(409);
  });

  it('never shows a query', () => {
    for (const error of [
      prisma(),
      prisma('P9999'),
      new Error('ECONNREFUSED db'),
    ]) {
      const { status, message } = safeError(error);
      expect(status).toBe(500);
      expect(message).toBe('Máy chủ gặp lỗi, bạn thử lại sau nhé');
    }
  });
});
