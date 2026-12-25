/** The Pro plan runs until a date, so an ended plan needs no clean-up. */
export const isPro = (until: Date | null | undefined, now = Date.now()) =>
  !!until && until.getTime() > now;

/** Visitor history a page owner can look back on */
export const FREE_DAYS = 7;

/** The address that opens this page, only while the plan runs */
export const servedDomain = (
  domain: { verified_host: string | null } | null | undefined,
  proUntil: Date | null | undefined,
) => (isPro(proUntil) && domain?.verified_host) || null;
