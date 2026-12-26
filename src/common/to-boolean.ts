/**
 * Multipart bodies carry booleans as strings. A field that was not sent stays
 * undefined, so the default of the model applies instead of `false`.
 */
export const toBoolean = (value: unknown): boolean | undefined =>
  value === undefined ? undefined : value === true || value === 'true';
