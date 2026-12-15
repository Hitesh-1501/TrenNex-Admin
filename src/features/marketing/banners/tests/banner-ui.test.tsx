import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BannersPage } from '../pages/BannersPage';
import { BannerForm } from '../components/BannerForm';
import { managed } from './fixtures';

const execute = vi.fn();
const useBanners = vi.fn();
const useBannerDestinations = vi.fn();
vi.mock('../hooks/useBannerOperation', () => ({
  useBannerOperation: () => ({
    recovery: null,
    pending: null,
    busy: false,
    execute,
    retry: vi.fn(),
    reconcile: vi.fn(),
  }),
}));
vi.mock('../hooks/useBanners', () => ({
  useBanners: (filters: unknown) => useBanners(filters),
  useBannerDestinations: (type: unknown) => useBannerDestinations(type),
}));
vi.mock('@/features/media', () => ({
  ApprovedAssetPicker: ({
    onSelect,
  }: {
    onSelect: (id: string, preview: { url: string; altText: string }) => void;
  }) => (
    <button
      type="button"
      onClick={() =>
        onSelect('med_123456789012345678901234', {
          url: 'https://example.test/banner.webp',
          altText: 'Approved',
        })
      }
    >
      Choose approved image
    </button>
  ),
}));

beforeEach(() => {
  execute.mockReset();
  useBanners.mockReset();
  useBannerDestinations.mockReset();
  useBannerDestinations.mockReturnValue({
    data: {
      pages: [
        {
          result: {
            items: [{ id: 'prd_abc', name: 'Lamp', availability: 'IN_STOCK' }],
          },
        },
      ],
    },
    isPending: false,
    isError: false,
    hasNextPage: false,
  });
});

describe('banner management presentation', () => {
  it('shows loading, empty, and read-only legacy states without fabricated totals', () => {
    useBanners.mockReturnValueOnce({ query: { isPending: true } });
    const view = render(
      <MemoryRouter>
        <BannersPage />
      </MemoryRouter>,
    );
    expect(screen.getByLabelText('Loading banners')).toBeInTheDocument();
    useBanners.mockReturnValue({
      query: {
        isPending: false,
        isError: false,
        data: {
          result: {
            items: [],
            legacyItems: [
              {
                id: 'bnr_legacy',
                schemaVersion: 1,
                title: 'Legacy Home',
                subtitle: '',
                image: null,
                placement: 'HOME_HERO',
                active: true,
                sortOrder: 1,
                actionType: 'DISPLAY_ONLY',
                actionValue: null,
                status: 'LEGACY_ACTIVE',
              },
            ],
          },
        },
      },
    });
    view.rerender(
      <MemoryRouter>
        <BannersPage />
      </MemoryRouter>,
    );
    expect(screen.getByText('Legacy Home')).toBeInTheDocument();
    expect(
      screen.getByText(/Legacy banners are read only/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/total banners/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Edit' }),
    ).not.toBeInTheDocument();
  });
  it('uses only a trusted cursor for the next page', () => {
    useBanners.mockImplementation((filters: { cursor?: string }) => ({
      query: {
        isPending: false,
        isError: false,
        data: {
          result: {
            items: [],
            ...(filters.cursor ? {} : { nextCursor: 'trusted-cursor' }),
          },
        },
      },
    }));
    render(
      <MemoryRouter>
        <BannersPage />
      </MemoryRouter>,
    );
    expect(screen.getByText('No banners in this page')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(useBanners).toHaveBeenLastCalledWith(
      expect.objectContaining({ cursor: 'trusted-cursor' }),
    );
    expect(screen.getByText('Page 2')).toBeInTheDocument();
  });
  it('saves a draft with selected media and an eligible destination', async () => {
    execute.mockResolvedValue(managed);
    render(
      <MemoryRouter>
        <BannerForm record={null} />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText('Title'), {
      target: { value: 'Copper collection' },
    });
    fireEvent.change(screen.getByLabelText('Alternative text'), {
      target: { value: 'Copper products' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Choose approved image' }),
    );
    fireEvent.change(screen.getByLabelText('Destination type'), {
      target: { value: 'PRODUCT' },
    });
    fireEvent.change(screen.getByLabelText('Destination'), {
      target: { value: 'prd_abc' },
    });
    expect(screen.getAllByAltText('Copper products')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Create draft' }));
    await waitFor(() => expect(execute).toHaveBeenCalledTimes(1));
    expect(execute.mock.calls[0][1]).toMatchObject({
      expectedRevision: 0,
      mediaAssetId: 'med_123456789012345678901234',
      destination: { type: 'PRODUCT', id: 'prd_abc' },
    });
  });
  it('preserves unsaved edits on an unchanged authorized render', () => {
    const view = render(
      <MemoryRouter>
        <BannerForm record={managed} />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText('Title'), {
      target: { value: 'Unsaved title' },
    });
    view.rerender(
      <MemoryRouter>
        <BannerForm record={managed} />
      </MemoryRouter>,
    );
    expect(screen.getByLabelText('Title')).toHaveValue('Unsaved title');
  });
  it('rejects missing image and invalid schedules before mutation', async () => {
    render(
      <MemoryRouter>
        <BannerForm record={null} />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText('Title'), {
      target: { value: 'New' },
    });
    fireEvent.change(screen.getByLabelText('Alternative text'), {
      target: { value: 'Banner' },
    });
    fireEvent.change(screen.getByLabelText('Start (optional)'), {
      target: { value: '2026-12-12T12:00' },
    });
    fireEvent.change(screen.getByLabelText('End (optional)'), {
      target: { value: '2026-12-12T11:00' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create draft' }));
    await waitFor(() =>
      expect(screen.getAllByRole('alert').length).toBeGreaterThan(0),
    );
    expect(execute).not.toHaveBeenCalled();
  });
});
