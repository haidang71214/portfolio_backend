import { AuthorizedMetadata } from '@common/interfaces/index';

/** Hidden or private details are only for the owner and admins. */
export const isOwnerOrAdmin = (
  viewer: AuthorizedMetadata | undefined,
  owner: string | null,
) => !!viewer && (viewer.userId === owner || viewer.user?.role === 'admin');
