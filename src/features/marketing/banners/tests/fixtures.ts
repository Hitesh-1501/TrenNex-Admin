import type { ManagedBanner } from '../schemas/banner.schema';

export const managed: ManagedBanner = {
  id: 'bnr_example',
  schemaVersion: 2,
  title: 'Copper collection',
  subtitle: 'New arrivals',
  altText: 'A copper collection',
  mediaAssetId: 'med_123456789012345678901234',
  image: null,
  placement: 'HOME_HERO',
  destination: { type: 'DISPLAY_ONLY' },
  status: 'DRAFT',
  active: false,
  sortOrder: 0,
  startAt: null,
  endAt: null,
  revision: 1,
  createdAt: '2026-12-11T10:00:00.000Z',
  updatedAt: '2026-12-11T10:00:00.000Z',
  publishedAt: null,
  createdBy: 'admin',
  updatedBy: 'admin',
};
