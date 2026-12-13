import { describe, expect, it } from 'vitest';
import { marketingOperation } from '../services/marketing.service';
import {
  campaignList,
  couponCreated,
  couponList,
  sectionList,
  targetsList,
} from '../schemas/marketing.schema';
import {
  discountRule,
  offerFormSchema,
  previewDiscount,
  rupeesMinor,
  percentBps,
  sectionFormSchema,
  utcDateTime,
} from '../utils/marketing-form';

const campaign = {
  id: 'cmp_1',
  schemaVersion: 2,
  label: 'December sale',
  kind: 'SEASONAL',
  status: 'PUBLISHED',
  active: true,
  target: { type: 'PRODUCT', ids: ['prd_1'] },
  discount: { type: 'PERCENT_BPS', valueMinorOrBps: 1250 },
  priority: 5,
  minEligibleMinor: 0,
  maxDiscountMinor: null,
  startAt: null,
  endAt: null,
  revision: 2,
  createdAt: null,
  updatedAt: null,
};
const coupon = {
  id: 'cpn_1',
  schemaVersion: 2,
  label: 'Welcome',
  codeLast4: 'ABCD',
  status: 'DRAFT',
  active: false,
  target: { type: 'BRAND', ids: ['brand_1'] },
  discount: { type: 'FIXED_PER_ITEM', valueMinorOrBps: 5000 },
  minEligibleMinor: 0,
  maxDiscountMinor: null,
  globalLimit: 100,
  perUserLimit: 1,
  redeemedCount: 0,
  startAt: null,
  endAt: null,
  revision: 1,
  createdAt: null,
  updatedAt: null,
};
const section = {
  id: 'sec_1',
  schemaVersion: 2,
  title: 'Featured',
  type: 'FEATURED_PRODUCTS',
  productIds: ['prd_1'],
  campaignId: null,
  sortOrder: 0,
  status: 'DRAFT',
  active: false,
  startAt: null,
  endAt: null,
  revision: 1,
  createdAt: null,
  updatedAt: null,
};
const wrap = (result: object) => ({ schemaVersion: 1, result });

describe('C6.4 marketing wire contracts', () => {
  it('accepts bounded campaign pages and rejects unapproved response fields', () => {
    expect(
      campaignList.parse(wrap({ items: [campaign], nextCursor: 'trusted' }))
        .result.items,
    ).toHaveLength(1);
    expect(
      campaignList.safeParse(wrap({ items: [{ ...campaign, private: 'no' }] }))
        .success,
    ).toBe(false);
  });
  it('keeps coupon list codes masked and validates transient create result', () => {
    expect(
      couponList.parse(wrap({ items: [coupon] })).result.items[0].codeLast4,
    ).toBe('ABCD');
    expect(
      couponList.safeParse(wrap({ items: [{ ...coupon, code: 'SECRET' }] }))
        .success,
    ).toBe(false);
    expect(
      couponCreated.parse(wrap({ coupon, code: 'TN12345678' })).result.code,
    ).toBe('TN12345678');
  });
  it('accepts only code-free expired coupon recovery and preserves other states', () => {
    const operationId = '961e3919-3661-400e-8c52-530b25223d2c';
    const expired = wrap({
      state: 'RECOVERY_EXPIRED',
      operationId,
      result: { coupon },
    });
    expect(marketingOperation.parse(expired).result.state).toBe(
      'RECOVERY_EXPIRED',
    );
    expect(
      marketingOperation.safeParse(
        wrap({
          state: 'RECOVERY_EXPIRED',
          operationId,
          result: { coupon, code: 'TN12345678' },
        }),
      ).success,
    ).toBe(false);
    expect(
      marketingOperation.safeParse(
        wrap({
          state: 'RECOVERY_EXPIRED',
          operationId,
          result: { coupon: { ...coupon, code: 'TN12345678' } },
        }),
      ).success,
    ).toBe(false);
    expect(
      marketingOperation.parse(wrap({ state: 'UNCONFIRMED', operationId }))
        .result.state,
    ).toBe('UNCONFIRMED');
    expect(
      marketingOperation.parse(
        wrap({
          state: 'COMMITTED',
          operationId,
          result: { coupon, code: 'TN12345678' },
        }),
      ).result.state,
    ).toBe('COMMITTED');
  });
  it('accepts managed and read-only legacy sections and bounded eligible targets', () => {
    const legacy = {
      id: 'home_1',
      schemaVersion: 1,
      title: 'Legacy',
      type: 'FEATURED',
      active: true,
      status: 'LEGACY_ACTIVE',
      sortOrder: 0,
      productIds: [],
      legacy: true,
    };
    expect(
      sectionList.parse(wrap({ items: [section], legacyItems: [legacy] }))
        .result.legacyItems,
    ).toHaveLength(1);
    expect(
      targetsList.parse(
        wrap({
          items: [{ id: 'prd_1', name: 'Lamp', availability: 'OUT_OF_STOCK' }],
        }),
      ).result.items[0].availability,
    ).toBe('OUT_OF_STOCK');
    expect(
      targetsList.safeParse(
        wrap({ items: [{ id: 'prd_1', name: 'Lamp', email: 'private' }] }),
      ).success,
    ).toBe(false);
  });
});

describe('marketing forms and exact unit conversions', () => {
  it('converts human percentages and INR without floating-point parsing', () => {
    expect(percentBps('12.50')).toBe(1250);
    expect(rupeesMinor('499.99')).toBe(49999);
    expect(rupeesMinor('499.999')).toBeNull();
    expect(discountRule('FIXED_PER_ITEM', '49.50')).toEqual({
      type: 'FIXED_PER_ITEM',
      valueMinorOrBps: 4950,
    });
    expect(
      previewDiscount(
        10000,
        { type: 'PERCENT_BPS', valueMinorOrBps: 1250 },
        1000,
      ),
    ).toBe(1000);
  });
  it('enforces target, schedule, section and coupon limits', () => {
    const offer = {
      label: 'Sale',
      kind: 'STANDARD',
      targetType: 'PRODUCT',
      targetIds: ['prd_1'],
      discountType: 'PERCENT_BPS',
      discountInput: '10.00',
      minInput: '0.00',
      maxInput: '',
      priority: 0,
      globalLimit: 100,
      perUserLimit: 1,
      startLocal: '',
      endLocal: '',
    };
    expect(offerFormSchema.safeParse(offer).success).toBe(true);
    expect(
      offerFormSchema.safeParse({ ...offer, kind: 'FLASH_SALE' }).success,
    ).toBe(false);
    expect(
      offerFormSchema.safeParse({
        ...offer,
        kind: 'FLASH_SALE',
        startLocal: '2026-12-12T11:00',
        endLocal: '2026-12-12T12:00',
      }).success,
    ).toBe(true);
    expect(
      offerFormSchema.safeParse({ ...offer, targetIds: [], globalLimit: 0 })
        .success,
    ).toBe(false);
    expect(
      offerFormSchema.safeParse({
        ...offer,
        startLocal: '2026-12-12T12:00',
        endLocal: '2026-12-12T11:00',
      }).success,
    ).toBe(false);
    const home = {
      title: 'Flash',
      type: 'FLASH_SALES',
      sortOrder: 0,
      productIds: ['prd_1'],
      campaignId: 'cmp_1',
      startLocal: '',
      endLocal: '',
    };
    expect(sectionFormSchema.safeParse(home).success).toBe(true);
    expect(
      sectionFormSchema.safeParse({ ...home, productIds: [] }).success,
    ).toBe(false);
    expect(
      sectionFormSchema.safeParse({
        ...home,
        productIds: Array(13).fill('prd_1'),
      }).success,
    ).toBe(false);
    expect(utcDateTime('')).toBeNull();
  });
});
