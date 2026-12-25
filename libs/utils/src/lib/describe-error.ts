const EMAIL = /[^\s@<>"']+@[^\s@<>"']+/g;

/**
 * What the log may hold about an error. Prisma puts the whole query, password
 * hash included, in its message, so for those only the code and stack are kept.
 */
export function describeError(error: unknown) {
  if (!(error instanceof Error)) return { name: typeof error };
  const { code } = error as { code?: unknown };
  return {
    name: error.name,
    code:
      typeof code === 'string' || typeof code === 'number' ? code : undefined,
    message: error.name.startsWith('Prisma')
      ? undefined
      : error.message.replace(EMAIL, '[email]').slice(0, 500),
    stack: error.stack
      ?.split('\n')
      .filter((line) => /^\s+at /.test(line))
      .slice(0, 8)
      .map((line) => line.trim()),
  };
}
