import { describe, expect, it } from 'vitest';
import {
  orderFilterRequest,
  orderImageUrl,
  orderMoney,
  orderTime,
} from '../utils/order-view';

describe('order presentation boundaries', () => {
  it('converts inclusive UTC calendar dates into an exclusive next-day bound', () => {
    expect(
      orderFilterRequest({
        status: 'PACKED',
        from: '2026-12-31',
        through: '2027-01-01',
      }),
    ).toEqual({
      request: {
        status: 'PACKED',
        limit: 25,
        placedFrom: '2026-12-31T00:00:00.000Z',
        placedBefore: '2027-01-02T00:00:00.000Z',
      },
      errors: {},
    });
  });
  it('rejects incomplete, reversed, invalid and overlong ranges before requests', () => {
    for (const filters of [
      { status: '' as const, from: '2026-01-01', through: '' },
      { status: '' as const, from: '', through: '2026-01-01' },
      { status: '' as const, from: '2026-01-02', through: '2026-01-01' },
      { status: '' as const, from: '2025-01-01', through: '2026-12-31' },
      { status: '' as const, from: '2026-02-30', through: '2026-03-01' },
      { status: '' as const, from: '9999-12-31', through: '9999-12-31' },
    ]) {
      expect(orderFilterRequest(filters).request).toBeNull();
    }
  });
  it('preserves unavailable values and exact safe minor-unit display', () => {
    expect(orderMoney(null)).toBe('Unavailable');
    expect(orderMoney(170910)).toContain('1,709.10');
    expect(orderMoney(Number.MAX_SAFE_INTEGER)).toContain('.91');
    expect(orderTime(null)).toBe('Unavailable');
  });
  it('allows only approved storage hosts for historical image references', () => {
    expect(orderImageUrl('https://example.com/pixel.png')).toBeNull();
    expect(orderImageUrl('javascript:alert(1)')).toBeNull();
    expect(
      orderImageUrl(
        'https://firebasestorage.googleapis.com/v0/b/trennex-staging-ebbeb.firebasestorage.app/o/image',
      ),
    ).toContain('firebasestorage.googleapis.com');
    expect(
      orderImageUrl(
        'https://firebasestorage.googleapis.com/v0/b/other-project/o/image',
      ),
    ).toBeNull();
    for (const unsafe of [
      'https://user:secret@firebasestorage.googleapis.com/v0/b/trennex-staging-ebbeb.firebasestorage.app/o/image',
      'https://firebasestorage.googleapis.com:444/v0/b/trennex-staging-ebbeb.firebasestorage.app/o/image',
      'https://firebasestorage.googleapis.com/v0/b/trennex-staging-ebbeb.firebasestorage.app.evil.test/o/image',
      'https://storage.googleapis.com/trennex-staging-ebbeb.firebasestorage.app.evil.test/image',
      'https://firebasestorage.googleapis.com/v0/b/trennex-staging-ebbeb.firebasestorage.app/o/image#fragment',
    ]) {
      expect(orderImageUrl(unsafe)).toBeNull();
    }
  });
});
