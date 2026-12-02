import { describe, expect, it, vi } from 'vitest';
import { dashboardResponseSchema } from '../schemas/dashboard.schema';
import { fetchAdminDashboard } from '../services/dashboard.service';
import { DashboardFailure } from '../types/dashboard.types';
import {
  dashboardDefaults,
  formatRupees,
  validateDashboardSections,
} from '../utils/dashboard';
import { fullResponse, fullSession } from './fixtures';

const callable = vi.fn();
vi.mock('@/lib/firebase/functions', () => ({
  getStagingFirebaseFunctions: vi.fn(async () => ({
    functions: {},
    sdk: {
      httpsCallable: (...args: unknown[]) => {
        callable('init', ...args);
        return (request: unknown) => callable('request', request);
      },
    },
  })),
}));

describe('C3.1 dashboard contract', () => {
  it('accepts the exact versioned response and rejects unsupported or malformed data', () => {
    expect(dashboardResponseSchema.safeParse(fullResponse).success).toBe(true);
    expect(
      dashboardResponseSchema.safeParse({ ...fullResponse, schemaVersion: 2 })
        .success,
    ).toBe(false);
    expect(
      dashboardResponseSchema.safeParse({
        ...fullResponse,
        sections: { ...fullResponse.sections, extra: 1 },
      }).success,
    ).toBe(false);
    expect(
      dashboardResponseSchema.safeParse({
        ...fullResponse,
        sections: {
          orders: {
            ...fullResponse.sections.orders,
            recent: Array(11).fill(fullResponse.sections.orders!.recent[0]),
          },
        },
      }).success,
    ).toBe(false);
  });

  it.each(['catalog', 'inventory', 'orders', 'promotions'] as const)(
    'validates a %s-only grant',
    (scope) => {
      const session = { ...fullSession, scopes: [scope] };
      const response = {
        ...fullResponse,
        sections: { [scope]: fullResponse.sections[scope] },
      };
      expect(
        validateDashboardSections(response, session, dashboardDefaults),
      ).toBe(true);
      expect(
        validateDashboardSections(fullResponse, session, dashboardDefaults),
      ).toBe(false);
    },
  );

  it('distinguishes a missing authorized section from real zero values', () => {
    const session = { ...fullSession, scopes: ['catalog'] as const };
    expect(
      validateDashboardSections(
        { ...fullResponse, sections: {} },
        session,
        dashboardDefaults,
      ),
    ).toBe(false);
    expect(
      validateDashboardSections(
        {
          ...fullResponse,
          sections: {
            catalog: {
              activeProducts: 0,
              categories: 0,
              brands: 0,
              variants: 0,
            },
          },
        },
        session,
        dashboardDefaults,
      ),
    ).toBe(true);
  });

  it('formats INR minor units and never converts bad values to zero', () => {
    expect(formatRupees(12345)).toContain('123.45');
    expect(formatRupees(null)).toBe('Unavailable');
    expect(formatRupees(-1)).toBe('Unavailable');
  });

  it('uses the named callable with only bounded options', async () => {
    callable.mockImplementation((phase) =>
      phase === 'request' ? Promise.resolve({ data: fullResponse }) : undefined,
    );
    await fetchAdminDashboard(
      fullSession,
      dashboardDefaults,
      new AbortController().signal,
      {},
    );
    expect(callable).toHaveBeenCalledWith(
      'init',
      expect.anything(),
      'getAdminDashboard',
      { timeout: 60000 },
    );
    expect(callable).toHaveBeenCalledWith('request', {
      days: 7,
      lowStockThreshold: 5,
    });
  });

  it('rejects invalid and unauthorized wire responses and late results', async () => {
    callable.mockImplementation((phase) =>
      phase === 'request'
        ? Promise.resolve({ data: { ...fullResponse, schemaVersion: 2 } })
        : undefined,
    );
    await expect(
      fetchAdminDashboard(
        fullSession,
        dashboardDefaults,
        new AbortController().signal,
        {},
      ),
    ).rejects.toMatchObject({ kind: 'invalid-response' });
    callable.mockImplementation((phase) =>
      phase === 'request'
        ? Promise.reject({ code: 'functions/permission-denied' })
        : undefined,
    );
    await expect(
      fetchAdminDashboard(
        fullSession,
        dashboardDefaults,
        new AbortController().signal,
        {},
      ),
    ).rejects.toMatchObject({ kind: 'denied' });
    const controller = new AbortController();
    callable.mockImplementation((phase) =>
      phase === 'request'
        ? new Promise((resolve) =>
            setTimeout(() => resolve({ data: fullResponse }), 0),
          )
        : undefined,
    );
    const request = fetchAdminDashboard(
      fullSession,
      dashboardDefaults,
      controller.signal,
      {},
    );
    controller.abort();
    await expect(request).rejects.toBeInstanceOf(DashboardFailure);
  });
});
