import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearRecovery,
  markCollision,
  readRecovery,
  rememberRecovery,
} from '../utils/banner-recovery';

const id = '961e3919-3661-400e-8c52-530b25223d2c';
describe('grant-scoped banner operation evidence', () => {
  beforeEach(() => sessionStorage.clear());
  it('preserves an uncertain marker and refuses duplicate new operations', () => {
    rememberRecovery('admin:1:promotions', id, 'SAVE');
    expect(readRecovery('admin:1:promotions')).toMatchObject({
      operationId: id,
      action: 'SAVE',
    });
    expect(() =>
      rememberRecovery('admin:1:promotions', crypto.randomUUID(), 'SAVE'),
    ).toThrow();
    clearRecovery('admin:1:promotions', crypto.randomUUID());
    expect(readRecovery('admin:1:promotions')).not.toBeNull();
    clearRecovery('admin:1:promotions', id);
    expect(readRecovery('admin:1:promotions')).toBeNull();
  });
  it('does not erase evidence after account or grant change', () => {
    rememberRecovery('admin:1:promotions', id, 'PUBLISH');
    expect(readRecovery('admin:2:promotions')).toBe('foreign');
    clearRecovery('admin:2:promotions', id);
    expect(readRecovery('admin:1:promotions')).not.toBeNull();
  });
  it('fails closed on malformed marker', () => {
    sessionStorage.setItem('trennex.marketing.banner.recovery.v1', '{');
    expect(readRecovery('admin:1:promotions')).toBe('corrupt');
  });
  it('preserves an operation ID collision across reloads for operator review', () => {
    rememberRecovery('admin:1:promotions', id, 'SAVE');
    markCollision('admin:1:promotions', id);
    expect(readRecovery('admin:1:promotions')).toMatchObject({
      operationId: id,
      collision: true,
    });
  });
});
