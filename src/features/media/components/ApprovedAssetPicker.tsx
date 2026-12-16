import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { CatalogLoading } from '@/components/catalog/CatalogStates';
import { catalogMessage } from '@/lib/catalog/catalog';
import { useApprovedMediaAssets } from '../hooks/useMedia';
import { searchPrefix } from '../utils/media-upload';

export function ApprovedAssetPicker({
  onSelect,
  onSelectedPreview,
  selectedIds = [],
  scope = 'catalog',
}: {
  onSelect: (
    assetId: string,
    preview?: { url: string; altText: string },
  ) => void;
  onSelectedPreview?: (preview: { url: string; altText: string }) => void;
  selectedIds?: readonly string[];
  scope?: 'catalog' | 'promotions';
}) {
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchPrefix(input)), 350);
    return () => window.clearTimeout(timer);
  }, [input]);
  const { session, query } = useApprovedMediaAssets(search, scope);
  const items = query.data?.pages.flatMap((page) => page.result.items) ?? [];
  const selected = items.find((item) => selectedIds.includes(item.id));
  const selectedUrl = selected?.full.url;
  const selectedAltText = selected?.altText;
  useEffect(() => {
    if (selectedUrl && onSelectedPreview)
      onSelectedPreview({ url: selectedUrl, altText: selectedAltText ?? '' });
  }, [selectedUrl, selectedAltText, onSelectedPreview]);
  return (
    <div className="catalog-media-picker">
      <label>
        Search approved media by name
        <input
          className="field"
          value={input}
          maxLength={80}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Name begins with…"
        />
      </label>
      {input.trim() && !searchPrefix(input) && (
        <p role="alert">
          Use letters, numbers, spaces or hyphens for prefix search.
        </p>
      )}
      {query.isPending && (
        <CatalogLoading label="Loading approved media" rows={2} />
      )}
      {query.isError && <p role="alert">{catalogMessage(query.error)}</p>}
      {query.data && !query.isError && items.length === 0 && (
        <p className="catalog-note">No approved media matches this search.</p>
      )}
      {query.isFetching && query.data && (
        <p role="status">Refreshing approved media…</p>
      )}
      <div className="catalog-media-options">
        {items.map((item) => (
          <div className="catalog-media-option" key={item.id}>
            <img src={item.thumbnail.url} alt={item.altText} loading="lazy" />
            <span>
              {item.displayName}
              <small className="catalog-id">{item.id}</small>
            </span>
            <Button
              variant="secondary"
              disabled={selectedIds.includes(item.id)}
              onClick={() =>
                onSelect(item.id, { url: item.full.url, altText: item.altText })
              }
            >
              {selectedIds.includes(item.id) ? 'Selected' : 'Select image'}
            </Button>
          </div>
        ))}
      </div>
      {query.hasNextPage && (
        <Button
          variant="secondary"
          busy={query.isFetchingNextPage}
          busyLabel="Loading more…"
          onClick={() => void query.fetchNextPage()}
        >
          Load more images
        </Button>
      )}
      {session?.scopes.includes('media') && (
        <p className="catalog-note">
          Need another image?{' '}
          <a href="/media" target="_blank" rel="noopener noreferrer">
            Open Media Library in a new tab
          </a>
          . Your form stays open here.
        </p>
      )}
    </div>
  );
}
