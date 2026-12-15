import { describe, expect, it } from 'vitest';
import { CatalogFailure } from '@/lib/catalog/catalog';
import {
  bannerDetailSchema,
  bannerDestinationsSchema,
  bannerFormSchema,
  bannerListSchema,
  bannerOperationSchema,
} from '../schemas/banner.schema';
import {
  defaultBannerValues,
  localDateTime,
  saveRequest,
  utcDateTime,
} from '../utils/banner-form';
import { managed } from './fixtures';
import { bannerMessage } from '../utils/banner-message';

const legacy = {
  id: 'bnr_legacy',
  schemaVersion: 1,
  title: 'Legacy',
  subtitle: '',
  image: null,
  placement: 'HOME_HERO',
  active: true,
  sortOrder: 1,
  actionType: 'DISPLAY_ONLY',
  actionValue: null,
  status: 'LEGACY_ACTIVE',
};
const envelope = (result: object) => ({ schemaVersion: 1, result });

describe('banner wire and form contracts', () => {
  it('accepts paged managed and read-only legacy responses', () => {
    expect(
      bannerListSchema.safeParse(
        envelope({
          items: [managed],
          legacyItems: [legacy],
          nextCursor: 'next',
        }),
      ).success,
    ).toBe(true);
    expect(
      bannerDetailSchema.safeParse(envelope({ banner: legacy })).success,
    ).toBe(true);
    expect(
      bannerDetailSchema.safeParse(envelope({ banner: managed })).success,
    ).toBe(true);
    expect(
      bannerListSchema.safeParse(
        envelope({ items: [{ ...managed, private: true }] }),
      ).success,
    ).toBe(false);
  });
  it('validates bounded trusted destination and reconciliation responses', () => {
    expect(
      bannerDestinationsSchema.safeParse(
        envelope({
          items: [{ id: 'prd_abc', name: 'Lamp', availability: 'LOW_STOCK' }],
        }),
      ).success,
    ).toBe(true);
    expect(
      bannerDestinationsSchema.safeParse(
        envelope({ items: [{ id: 'prd_abc', name: 'Lamp', privateCost: 5 }] }),
      ).success,
    ).toBe(false);
    expect(
      bannerOperationSchema.safeParse(
        envelope({
          state: 'UNCONFIRMED',
          operationId: '961e3919-3661-400e-8c52-530b25223d2c',
        }),
      ).success,
    ).toBe(true);
  });
  it('prefills saved fields and converts local schedule to UTC', () => {
    const form = defaultBannerValues({
      ...managed,
      destination: { type: 'PRODUCT', id: 'prd_abc' },
      startAt: '2026-12-11T10:00:00.000Z',
    });
    expect(form.destinationId).toBe('prd_abc');
    expect(utcDateTime(localDateTime('2026-12-11T10:00:00.000Z'))).toBe(
      '2026-12-11T10:00:00.000Z',
    );
    const request = saveRequest(
      form,
      managed,
      '961e3919-3661-400e-8c52-530b25223d2c',
    );
    expect(request).toMatchObject({
      bannerId: managed.id,
      expectedRevision: 1,
      destination: { type: 'PRODUCT', id: 'prd_abc' },
      startAt: '2026-12-11T10:00:00.000Z',
    });
  });
  it('rejects invalid schedule and missing destination', () => {
    const form = defaultBannerValues(managed);
    expect(
      bannerFormSchema.safeParse({
        ...form,
        destinationType: 'PRODUCT',
        destinationId: '',
      }).success,
    ).toBe(false);
    expect(
      bannerFormSchema.safeParse({
        ...form,
        startLocal: '2026-12-11T12:00',
        endLocal: '2026-12-11T11:00',
      }).success,
    ).toBe(false);
  });
  it('explains banner prerequisites and operation reuse without claiming success', () => {
    expect(bannerMessage(new CatalogFailure('restricted'))).toMatch(
      /legacy banners/i,
    );
    expect(bannerMessage(new CatalogFailure('duplicate'))).toMatch(
      /trusted operation status/i,
    );
    expect(bannerMessage(new CatalogFailure('conflict'))).toMatch(
      /revision changed/i,
    );
  });
});
