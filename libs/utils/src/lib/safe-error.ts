import { HttpException, HttpStatus } from '@nestjs/common';

const PRISMA: Record<string, [number, string]> = {
  P2025: [HttpStatus.NOT_FOUND, 'Không tìm thấy dữ liệu'],
  P2002: [HttpStatus.CONFLICT, 'Dữ liệu này đã có rồi'],
  P2003: [HttpStatus.CONFLICT, 'Dữ liệu này đang được dùng ở nơi khác'],
};

/**
 * What a visitor may see of an error. Only messages written for people pass:
 * Prisma and network errors can carry whole queries, so they get a plain line.
 */
export function safeError(error: any): {
  status: number;
  message: string | string[];
} {
  if (error instanceof HttpException) {
    if (error.getStatus() === 413) {
      return {
        status: 413,
        message: 'File nặng quá, bạn chọn file dưới 5 MB nhé',
      };
    }
    const body = error.getResponse();
    const message =
      typeof body === 'object' && 'message' in body
        ? (body.message as string | string[])
        : error.message;
    return { status: error.getStatus(), message };
  }
  const known = String(error?.name).startsWith('Prisma') && PRISMA[error.code];
  const [status, message] = known || [
    HttpStatus.INTERNAL_SERVER_ERROR,
    'Máy chủ gặp lỗi, bạn thử lại sau nhé',
  ];
  return { status, message };
}
