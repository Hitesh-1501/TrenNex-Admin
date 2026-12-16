import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApprovedAssetPicker } from '../components/ApprovedAssetPicker';
import { MediaPage } from '../pages/MediaPage';

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  fetchNextPage: vi.fn(),
  refresh: vi.fn(),
  archive: vi.fn(),
  confirmed: vi.fn(),
  session: { uid: 'admin', grantVersion: 1, scopes: ['catalog'] as string[] },
  items: [] as unknown[],
  pageItems: [] as unknown[],
}));
vi.mock('../hooks/useMedia', () => ({
  useApprovedMediaAssets: () => ({
    session: mocks.session,
    query: {
      data: { pages: [{ result: { items: mocks.items } }] },
      isPending: false,
      isError: false,
      isFetching: false,
      hasNextPage: true,
      isFetchingNextPage: false,
      fetchNextPage: mocks.fetchNextPage,
    },
  }),
  useMedia: () => ({
    session: { ...mocks.session, scopes: ['media'] },
    query: {
      data: { pages: [{ result: { items: mocks.pageItems } }] },
      isPending: false,
      isError: false,
      isFetching: false,
      hasNextPage: true,
      isFetchingNextPage: false,
      fetchNextPage: mocks.fetchNextPage,
    },
    refresh: mocks.refresh,
    confirmed: mocks.confirmed,
    archive: { mutateAsync: mocks.archive, isPending: false },
  }),
}));
vi.mock('../components/MediaUpload', () => ({ MediaUpload: () => null }));
vi.mock('../components/PendingMedia', () => ({ PendingMedia: () => null }));
vi.mock('@/components/catalog/CatalogDialog', () => ({
  CatalogDialog: ({
    open,
    children,
  }: {
    open: boolean;
    children: React.ReactNode;
  }) => (open ? <div role="dialog">{children}</div> : null),
}));

const descriptor = {
  storagePath: `catalog/media/med_${'a'.repeat(24)}/thumb.webp`,
  url: 'https://example.test/asset.webp',
  altText: 'Copper portrait',
  sortOrder: 1,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.session = { uid: 'admin', grantVersion: 1, scopes: ['catalog'] };
  mocks.items = [
    {
      id: `med_${'a'.repeat(24)}`,
      displayName: 'Copper portrait',
      altText: 'Copper portrait',
      thumbnail: descriptor,
      full: descriptor,
    },
  ];
  mocks.pageItems = [
    {
      ...(mocks.items[0] as Record<string, unknown>),
      status: 'APPROVED',
      origin: 'ADMIN_UPLOAD',
      normalizedName: 'copper portrait',
      contentType: 'image/webp',
      width: 120,
      height: 90,
      byteLength: 1024,
      revision: 1,
      createdAt: null,
      updatedAt: null,
    },
  ];
});

describe('media library and catalog picker', () => {
  it('allows catalog-only selection without exposing media management navigation', () => {
    render(<ApprovedAssetPicker onSelect={mocks.select} />);
    fireEvent.click(screen.getByRole('button', { name: 'Select image' }));
    expect(mocks.select).toHaveBeenCalledWith(`med_${'a'.repeat(24)}`, {
      url: 'https://example.test/asset.webp',
      altText: 'Copper portrait',
    });
    expect(screen.queryByRole('link', { name: /Media Library/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Load more images' }));
    expect(mocks.fetchNextPage).toHaveBeenCalledOnce();
  });

  it('marks existing selections and exposes upload navigation only to media admins', () => {
    mocks.session = { ...mocks.session, scopes: ['catalog', 'media'] };
    render(
      <ApprovedAssetPicker
        onSelect={mocks.select}
        selectedIds={[`med_${'a'.repeat(24)}`]}
      />,
    );
    expect(
      screen.getByRole('button', { name: 'Selected' }).hasAttribute('disabled'),
    ).toBe(true);
    expect(
      screen
        .getByRole('link', { name: /Open Media Library/ })
        .getAttribute('target'),
    ).toBe('_blank');
  });

  it('restores a saved selection preview from an approved loaded result', () => {
    const onSelectedPreview = vi.fn();
    render(
      <ApprovedAssetPicker
        onSelect={mocks.select}
        onSelectedPreview={onSelectedPreview}
        selectedIds={[`med_${'a'.repeat(24)}`]}
        scope="promotions"
      />,
    );
    expect(onSelectedPreview).toHaveBeenCalledWith({
      url: 'https://example.test/asset.webp',
      altText: 'Copper portrait',
    });
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it('does not invent a preview when the saved asset is absent', () => {
    const onSelectedPreview = vi.fn();
    render(
      <ApprovedAssetPicker
        onSelect={mocks.select}
        onSelectedPreview={onSelectedPreview}
        selectedIds={[`med_${'b'.repeat(24)}`]}
      />,
    );
    expect(onSelectedPreview).not.toHaveBeenCalled();
  });

  it('renders media details, bounded pagination and image preview', () => {
    render(<MediaPage />);
    expect(screen.getByRole('heading', { name: 'Media library' })).toBeTruthy();
    expect(screen.getByText('Copper portrait')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: 'Preview Copper portrait' }),
    );
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText('Asset ID')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Load more media' }));
    expect(mocks.fetchNextPage).toHaveBeenCalledOnce();
  });

  it('shows an honest empty state', () => {
    mocks.pageItems = [];
    render(<MediaPage />);
    expect(
      screen.getByRole('heading', { name: 'No media in this view' }),
    ).toBeTruthy();
  });
});
