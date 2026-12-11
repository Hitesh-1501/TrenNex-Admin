import { useEffect, useState } from 'react';
import { Archive, ImagePlus, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CatalogDialog } from '@/components/catalog/CatalogDialog';
import { CatalogLoading } from '@/components/catalog/CatalogStates';
import {
  CatalogFailure,
  catalogMessage,
  catalogOwner,
} from '@/lib/catalog/catalog';
import { getMediaOperation } from '../services/media.service';
import { useMedia } from '../hooks/useMedia';
import type { MediaAsset } from '../schemas/media.schema';
import { searchPrefix } from '../utils/media-upload';
import { MediaUpload } from '../components/MediaUpload';
import { PendingMedia } from '../components/PendingMedia';

type ArchiveAttempt = {
  assetId: string;
  revision: number;
  operationId: string;
};

export function MediaPage() {
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<
    'all' | 'APPROVED' | 'ARCHIVED' | 'REJECTED'
  >('all');
  const [contentType, setContentType] = useState<
    'all' | 'image/jpeg' | 'image/png' | 'image/webp'
  >('all');
  const [selected, setSelected] = useState<MediaAsset | null>(null);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [attempt, setAttempt] = useState<ArchiveAttempt | null>(null);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchPrefix(input)), 350);
    return () => window.clearTimeout(timer);
  }, [input]);
  const media = useMedia({
    limit: 25,
    ...(status !== 'all' ? { status } : {}),
    ...(contentType !== 'all' ? { contentType } : {}),
    ...(search ? { searchPrefix: search } : {}),
  });
  const owner = media.session ? catalogOwner(media.session) : null;
  const items =
    media.query.data?.pages.flatMap((page) => page.result.items) ?? [];
  const archive = async () => {
    if (!selected || !owner) return;
    if (attempt && attempt.assetId !== selected.id) return;
    const request = attempt ?? {
      assetId: selected.id,
      revision: selected.revision,
      operationId: crypto.randomUUID(),
    };
    setAttempt(request);
    try {
      const result = await media.archive.mutateAsync(request);
      if (result.result.asset.status === 'ARCHIVED') {
        setAttempt(null);
        setConfirmArchive(false);
        setSelected(null);
        setNotice(
          'Media archived. Existing catalog references remain available.',
        );
      }
    } catch (error) {
      setNotice(catalogMessage(error));
      if (
        error instanceof CatalogFailure &&
        !['uncertain', 'offline', 'invalid-response'].includes(error.kind)
      )
        setAttempt(null);
    }
  };
  const reconcileArchive = async () => {
    if (!attempt) return;
    try {
      const result = (await getMediaOperation(attempt.operationId)).result;
      if (result.state === 'COMMITTED' && result.action === 'ARCHIVE') {
        setAttempt(null);
        setConfirmArchive(false);
        setSelected(null);
        setNotice('Trusted backend confirmed the archive.');
        void media.confirmed();
      } else
        setNotice(
          'Archive remains unconfirmed. Keep this operation ID and retry the same action.',
        );
    } catch (error) {
      setNotice(catalogMessage(error));
    }
  };
  return (
    <div className="page-stack catalog-page media-page">
      <header className="page-heading">
        <div>
          <span className="eyebrow">MEDIA LIBRARY / STAGING</span>
          <h1>Media library</h1>
          <p>Review approved imagery and prepare trusted catalog assets.</p>
        </div>
        <a className="button button-primary" href="#media-upload">
          <ImagePlus size={16} /> Upload media
        </a>
      </header>
      {notice && (
        <p className="catalog-note" role="status">
          {notice}
        </p>
      )}
      <div className="catalog-toolbar media-toolbar">
        <label>
          Search by name prefix
          <input
            className="field"
            value={input}
            maxLength={80}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Name begins with…"
          />
        </label>
        <label>
          Status
          <select
            className="field"
            value={status}
            onChange={(event) => setStatus(event.target.value as typeof status)}
          >
            <option value="all">All statuses</option>
            <option value="APPROVED">Approved</option>
            <option value="ARCHIVED">Archived</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </label>
        <label>
          Image type
          <select
            className="field"
            value={contentType}
            onChange={(event) =>
              setContentType(event.target.value as typeof contentType)
            }
          >
            <option value="all">All types</option>
            <option value="image/jpeg">JPEG</option>
            <option value="image/png">PNG</option>
            <option value="image/webp">WebP</option>
          </select>
        </label>
        <Button
          variant="secondary"
          busy={media.query.isFetching}
          busyLabel="Refreshing…"
          onClick={() => void media.refresh()}
        >
          <RefreshCw size={16} /> Refresh
        </Button>
      </div>
      {input.trim() && !searchPrefix(input) && (
        <p role="alert" className="catalog-error">
          Search must start with a letter or number and use only spaces or
          hyphens.
        </p>
      )}
      {media.query.isPending && (
        <div className="surface">
          <CatalogLoading label="Loading media" rows={4} />
        </div>
      )}
      {media.query.isError && (
        <div className="surface catalog-state" role="alert">
          <h2>Media unavailable</h2>
          <p>{catalogMessage(media.query.error)}</p>
          <Button variant="secondary" onClick={() => void media.refresh()}>
            Retry
          </Button>
        </div>
      )}
      {media.query.data && !media.query.isError && items.length === 0 && (
        <div className="surface catalog-state">
          <h2>No media in this view</h2>
          <p>
            Try another filter, or upload an image. Pending tickets appear
            below.
          </p>
        </div>
      )}
      {media.query.data && (
        <>
          <div className="media-grid">
            {items.map((asset) => (
              <article className="surface media-card" key={asset.id}>
                <button
                  className="media-card-image"
                  onClick={() => setSelected(asset)}
                  aria-label={`Preview ${asset.displayName}`}
                >
                  <img
                    src={asset.thumbnail.url}
                    alt={asset.altText}
                    loading="lazy"
                  />
                </button>
                <div className="media-card-body">
                  <span
                    className={`media-status media-status-${asset.status.toLowerCase()}`}
                  >
                    {asset.status.toLowerCase()}
                  </span>
                  <h2>{asset.displayName}</h2>
                  <p>
                    {asset.width} × {asset.height} ·{' '}
                    {asset.contentType.replace('image/', '').toUpperCase()}
                  </p>
                  <Button
                    variant="secondary"
                    onClick={() => setSelected(asset)}
                  >
                    View details
                  </Button>
                </div>
              </article>
            ))}
          </div>
          {media.query.isFetching && <p role="status">Refreshing media…</p>}
          {media.query.hasNextPage && (
            <Button
              variant="secondary"
              busy={media.query.isFetchingNextPage}
              busyLabel="Loading more…"
              onClick={() => void media.query.fetchNextPage()}
            >
              Load more media
            </Button>
          )}
        </>
      )}
      {owner && (
        <div id="media-upload">
          <MediaUpload
            owner={owner}
            onConfirmed={media.confirmed}
            onTicketCreated={media.pendingChanged}
          />
          <PendingMedia owner={owner} onConfirmed={media.confirmed} />
        </div>
      )}
      <CatalogDialog
        open={Boolean(selected) && !confirmArchive}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        title={selected?.displayName ?? 'Media details'}
        description="Approved media metadata and preview"
      >
        {selected && (
          <div className="media-detail">
            <img src={selected.full.url} alt={selected.altText} />
            <dl>
              <div>
                <dt>Status</dt>
                <dd>{selected.status}</dd>
              </div>
              <div>
                <dt>Asset ID</dt>
                <dd className="catalog-id">{selected.id}</dd>
              </div>
              <div>
                <dt>Type</dt>
                <dd>{selected.contentType}</dd>
              </div>
              <div>
                <dt>Dimensions</dt>
                <dd>
                  {selected.width} × {selected.height}
                </dd>
              </div>
              <div>
                <dt>Source size</dt>
                <dd>{(selected.byteLength / 1024).toFixed(1)} KiB</dd>
              </div>
              <div>
                <dt>Alternative text</dt>
                <dd>{selected.altText}</dd>
              </div>
              <div>
                <dt>Revision</dt>
                <dd>{selected.revision}</dd>
              </div>
            </dl>
            {selected.status === 'APPROVED' && (
              <Button
                variant="destructive"
                onClick={() => setConfirmArchive(true)}
              >
                <Archive size={16} /> Archive media
              </Button>
            )}
          </div>
        )}
      </CatalogDialog>
      <CatalogDialog
        open={confirmArchive}
        onOpenChange={setConfirmArchive}
        title="Archive media?"
        description="New catalog assignments will be blocked. Existing references remain readable."
        busy={media.archive.isPending}
      >
        {selected && (
          <div className="catalog-form-actions">
            <Button
              variant="secondary"
              onClick={() => setConfirmArchive(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              busy={media.archive.isPending}
              busyLabel="Archiving…"
              onClick={() => void archive()}
            >
              Confirm archive
            </Button>
            {attempt && (
              <Button
                variant="secondary"
                onClick={() => void reconcileArchive()}
              >
                Check trusted status
              </Button>
            )}
          </div>
        )}
        {attempt && (
          <p className="catalog-id">Operation {attempt.operationId}</p>
        )}
      </CatalogDialog>
    </div>
  );
}
