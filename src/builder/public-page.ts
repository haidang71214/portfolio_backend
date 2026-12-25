import type { PageDoc } from './page-doc';

/** Block types that print the owner's email */
const SHOWS_EMAIL = new Set(['contact', 'footer']);
const PRIVATE_KEYS = ['user_id', 'credential_id'] as const;

const withoutPrivate = (row: object) => {
  const copy: Record<string, unknown> = { ...row };
  for (const key of PRIVATE_KEYS) delete copy[key];
  return copy;
};

/** Visitors get what the page shows, not everything that is stored */
export function publicDoc(doc: PageDoc): PageDoc {
  return { ...doc, blocks: doc.blocks.filter((block) => !block.hidden) };
}

export function publicData<T extends { owner: { email: string | null } }>(
  data: T,
  doc: PageDoc,
) {
  const email = doc.blocks.some((block) => SHOWS_EMAIL.has(block.type))
    ? data.owner.email
    : '';
  const lists = Object.fromEntries(
    Object.entries(data).map(([key, value]) => [
      key,
      Array.isArray(value) ? value.map(withoutPrivate) : value,
    ]),
  );
  return { ...lists, owner: { ...data.owner, email } };
}
