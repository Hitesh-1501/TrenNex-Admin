import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MarketingList } from '../components/MarketingList';

const useMarketingList = vi.fn();
vi.mock('../hooks/useMarketingData', () => ({
  useMarketingList: (...args: unknown[]) => useMarketingList(...args),
}));
vi.mock('../context/marketing-operation-context', () => ({
  useMarketingOperation: () => ({ recovery: null, pending: null, busy: false }),
}));
beforeEach(() => useMarketingList.mockReset());

describe('marketing management lists', () => {
  it('shows bounded campaign pages and passes only trusted cursor and supported filters', () => {
    useMarketingList.mockImplementation(
      (_entity: string, filters: { cursor?: string }) => ({
        isPending: false,
        isError: false,
        data: {
          result: {
            items: [],
            ...(filters?.cursor ? {} : { nextCursor: 'signed-cursor' }),
          },
        },
        refetch: vi.fn(),
      }),
    );
    render(
      <MemoryRouter>
        <MarketingList entity="campaign" />
      </MemoryRouter>,
    );
    expect(screen.getByText('No records on this page')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(useMarketingList).toHaveBeenLastCalledWith('campaign', {
      cursor: 'signed-cursor',
    });
    expect(screen.getByText('Page 2')).toBeInTheDocument();
  });
  it('displays masked coupon codes and never a full code', () => {
    useMarketingList.mockReturnValue({
      isPending: false,
      isError: false,
      data: {
        result: {
          items: [
            {
              id: 'cpn_1',
              schemaVersion: 2,
              label: 'Welcome',
              codeLast4: 'ABCD',
              status: 'DRAFT',
              active: false,
              target: { type: 'PRODUCT', ids: ['prd_1'] },
              discount: { type: 'PERCENT_BPS', valueMinorOrBps: 1000 },
              minEligibleMinor: 0,
              maxDiscountMinor: null,
              globalLimit: 100,
              perUserLimit: 1,
              redeemedCount: 0,
              startAt: null,
              endAt: null,
              revision: 1,
              updatedAt: null,
            },
          ],
        },
      },
      refetch: vi.fn(),
    });
    render(
      <MemoryRouter>
        <MarketingList entity="coupon" />
      </MemoryRouter>,
    );
    expect(screen.getByText('Code ••••ABCD')).toBeInTheDocument();
    expect(screen.queryByText('TN12345678')).not.toBeInTheDocument();
  });
  it('labels legacy Home sections read only', () => {
    useMarketingList.mockReturnValue({
      isPending: false,
      isError: false,
      data: {
        result: {
          items: [],
          legacyItems: [
            {
              id: 'home_1',
              title: 'Original Home',
              type: 'FEATURED',
              status: 'LEGACY_ACTIVE',
              productIds: ['prd_1'],
            },
          ],
        },
      },
      refetch: vi.fn(),
    });
    render(
      <MemoryRouter>
        <MarketingList entity="section" />
      </MemoryRouter>,
    );
    expect(screen.getByText('Original Home')).toBeInTheDocument();
    expect(screen.getByText('Legacy · read only')).toBeInTheDocument();
  });
  it('renders distinct loading and error states', () => {
    useMarketingList.mockReturnValueOnce({ isPending: true, isError: false });
    const view = render(
      <MemoryRouter>
        <MarketingList entity="campaign" />
      </MemoryRouter>,
    );
    expect(screen.getByLabelText('Loading promotions')).toBeInTheDocument();
    useMarketingList.mockReturnValue({
      isPending: false,
      isError: true,
      error: new Error('network'),
      refetch: vi.fn(),
    });
    view.rerender(
      <MemoryRouter>
        <MarketingList entity="campaign" />
      </MemoryRouter>,
    );
    expect(screen.getByText('Promotions unavailable')).toBeInTheDocument();
  });
});
