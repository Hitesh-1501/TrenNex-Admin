import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { UploadTask } from 'firebase/storage';
import { Button } from '@/components/ui/button';
import { catalogMessage } from '@/lib/catalog/catalog';
import { usePendingMedia } from '../hooks/useMedia';
import {
  beginMedia,
  finalizeMedia,
  getMediaOperation,
  transferMedia,
} from '../services/media.service';
import type { PendingMediaTicket } from '../schemas/media.schema';
import {
  displayNameFor,
  fileSha256,
  forgetBegin,
  forgetRecovery,
  readBegins,
  readRecovery,
  rememberRecovery,
  validateMediaFile,
  type BeginMarker,
} from '../utils/media-upload';

export function PendingMedia({
  owner,
  onConfirmed,
}: {
  owner: string;
  onConfirmed: () => void | Promise<void>;
}) {
  const query = usePendingMedia();
  const [busy, setBusy] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<string, string>>({});
  const [altText, setAltText] = useState<Record<string, string>>({});
  const [now, setNow] = useState(() => Date.now());
  const alive = useRef(true);
  const activeTasks = useRef(new Set<UploadTask>());
  useEffect(() => {
    alive.current = true;
    const tasks = activeTasks.current;
    return () => {
      alive.current = false;
      tasks.forEach((task) => task.cancel());
      tasks.clear();
    };
  }, [owner]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const tickets = query.data?.pages.flatMap((page) => page.result.items) ?? [];
  const begins = readBegins(owner);
  const orphaned =
    query.data && !query.hasNextPage
      ? readRecovery(owner).filter(
          (item) =>
            !tickets.some((ticket) => ticket.uploadId === item.uploadId),
        )
      : [];
  const message = (uploadId: string, value: string) =>
    setMessages((current) => ({ ...current, [uploadId]: value }));
  const finalize = async (ticket: PendingMediaTicket, generation: string) => {
    const saved = readRecovery(owner).find(
      (item) => item.uploadId === ticket.uploadId,
    );
    const operationId =
      ticket.finalizeOperationId ??
      saved?.finalizeOperationId ??
      crypto.randomUUID();
    const text =
      ticket.finalizeAltText ??
      saved?.altText ??
      altText[ticket.uploadId]?.trim() ??
      ticket.displayName;
    if (!text || text.length > 200) {
      message(ticket.uploadId, 'Enter valid alternative text.');
      return;
    }
    setBusy(ticket.uploadId);
    try {
      const existing = ticket.finalizeOperationId
        ? (await getMediaOperation(ticket.finalizeOperationId)).result
        : null;
      if (!alive.current) return;
      if (existing?.state === 'COMMITTED' && existing.action === 'FINALIZE') {
        forgetRecovery(owner, ticket.uploadId);
        message(
          ticket.uploadId,
          'Trusted approval confirmed. Refreshing media.',
        );
        void onConfirmed();
        await query.refetch();
        return;
      }
      if (existing?.state === 'REJECTED') {
        forgetRecovery(owner, ticket.uploadId);
        message(ticket.uploadId, 'Trusted processing rejected this file.');
        await query.refetch();
        return;
      }
      rememberRecovery(owner, {
        uploadId: ticket.uploadId,
        sha256: ticket.sha256,
        contentType: ticket.expectedContentType,
        byteLength: ticket.byteLength,
        displayName: ticket.displayName,
        expiresAt: ticket.expiresAt ?? '',
        objectGeneration: generation,
        finalizeOperationId: operationId,
        altText: text,
      });
      const result = (
        await finalizeMedia({
          operationId,
          uploadId: ticket.uploadId,
          objectGeneration: generation,
          altText: text,
        })
      ).result;
      if (result.state === 'COMMITTED') {
        forgetRecovery(owner, ticket.uploadId);
        message(
          ticket.uploadId,
          'Trusted approval confirmed. Refreshing media.',
        );
        void onConfirmed();
      } else {
        forgetRecovery(owner, ticket.uploadId);
        message(ticket.uploadId, 'Trusted processing rejected this file.');
      }
      await query.refetch();
    } catch (error) {
      message(
        ticket.uploadId,
        `${catalogMessage(error)} Keep this ticket and operation ID.`,
      );
    } finally {
      setBusy(null);
    }
  };
  const reselect = async (
    ticket: PendingMediaTicket,
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const validation = validateMediaFile(file);
    if (
      validation ||
      file.type !== ticket.expectedContentType ||
      file.size !== ticket.byteLength
    ) {
      message(
        ticket.uploadId,
        validation ?? 'This file does not match the original ticket.',
      );
      return;
    }
    setBusy(ticket.uploadId);
    try {
      if ((await fileSha256(file)) !== ticket.sha256)
        throw new Error(
          'This is not the exact original file. Choose the original image.',
        );
      if (!ticket.expiresAt || Date.parse(ticket.expiresAt) <= now)
        throw new Error(
          'This upload ticket expired. Request operator reconciliation.',
        );
      const transfer = await transferMedia(
        file,
        {
          uploadId: ticket.uploadId,
          storagePath: ticket.storagePath,
          expectedContentType: ticket.expectedContentType,
          byteLength: ticket.byteLength,
          sha256: ticket.sha256,
          grantVersion: ticket.grantVersion,
          expiresAt: ticket.expiresAt,
        },
        (progress) => message(ticket.uploadId, `Transferring ${progress}%…`),
        () => alive.current,
      );
      if (!alive.current) {
        transfer.task.cancel();
        return;
      }
      activeTasks.current.add(transfer.task);
      let generation: string;
      try {
        generation = await transfer.generation;
      } finally {
        activeTasks.current.delete(transfer.task);
      }
      if (!alive.current) return;
      setBusy(null);
      await finalize(ticket, generation);
    } catch (error) {
      message(
        ticket.uploadId,
        error instanceof Error ? error.message : catalogMessage(error),
      );
      setBusy(null);
    }
  };
  const resumeBegin = async (
    marker: BeginMarker,
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (
      validateMediaFile(file) ||
      file.type !== marker.contentType ||
      file.size !== marker.byteLength ||
      displayNameFor(file.name) !== marker.displayName
    ) {
      message(
        marker.operationId,
        'Choose the exact original file for this operation.',
      );
      return;
    }
    setBusy(marker.operationId);
    try {
      if ((await fileSha256(file)) !== marker.sha256)
        throw new Error(
          'The selected file does not match the original SHA-256.',
        );
      const status = (await getMediaOperation(marker.operationId)).result;
      if (
        status.state === 'REJECTED' ||
        (status.state === 'COMMITTED' && status.action !== 'BEGIN')
      )
        throw new Error(
          'The original begin operation cannot be retried. Request operator reconciliation.',
        );
      const ticket = (
        await beginMedia({
          operationId: marker.operationId,
          contentType: file.type as 'image/jpeg' | 'image/png' | 'image/webp',
          byteLength: file.size,
          sha256: marker.sha256,
          displayName: marker.displayName,
        })
      ).result;
      rememberRecovery(owner, {
        uploadId: ticket.uploadId,
        beginOperationId: marker.operationId,
        sha256: marker.sha256,
        contentType: file.type,
        byteLength: file.size,
        displayName: marker.displayName,
        expiresAt: ticket.expiresAt,
      });
      forgetBegin(owner, marker.operationId);
      if (Date.parse(ticket.expiresAt) <= now)
        throw new Error(
          'The original ticket expired. Request operator reconciliation.',
        );
      const refreshed = await query.refetch();
      const recorded = refreshed.data?.pages
        .flatMap((page) => page.result.items)
        .find((item) => item.uploadId === ticket.uploadId);
      let generation = recorded?.objectGeneration ?? null;
      if (!generation) {
        const transfer = await transferMedia(
          file,
          ticket,
          (progress) =>
            message(marker.operationId, `Transferring ${progress}%…`),
          () => alive.current,
        );
        if (!alive.current) {
          transfer.task.cancel();
          return;
        }
        activeTasks.current.add(transfer.task);
        try {
          generation = await transfer.generation;
        } finally {
          activeTasks.current.delete(transfer.task);
        }
      }
      if (!alive.current) return;
      const operationId = crypto.randomUUID();
      rememberRecovery(owner, {
        uploadId: ticket.uploadId,
        beginOperationId: marker.operationId,
        sha256: marker.sha256,
        contentType: file.type,
        byteLength: file.size,
        displayName: marker.displayName,
        expiresAt: ticket.expiresAt,
        objectGeneration: generation,
        finalizeOperationId: operationId,
        altText: marker.displayName,
      });
      const result = (
        await finalizeMedia({
          operationId,
          uploadId: ticket.uploadId,
          objectGeneration: generation,
          altText: marker.displayName,
        })
      ).result;
      if (result.state === 'COMMITTED') {
        forgetRecovery(owner, ticket.uploadId);
        message(marker.operationId, 'Trusted approval confirmed.');
        void onConfirmed();
      } else {
        forgetRecovery(owner, ticket.uploadId);
        message(marker.operationId, 'Trusted processing rejected this image.');
      }
      await query.refetch();
    } catch (error) {
      message(
        marker.operationId,
        `${catalogMessage(error)} Keep the original operation ID.`,
      );
    } finally {
      setBusy(null);
    }
  };
  const reconcileOrphan = async (uploadId: string, operationId: string) => {
    setBusy(uploadId);
    try {
      const result = (await getMediaOperation(operationId)).result;
      if (result.state === 'COMMITTED' && result.action === 'FINALIZE') {
        forgetRecovery(owner, uploadId);
        message(uploadId, 'Trusted approval confirmed. Refreshing media.');
        void onConfirmed();
      } else if (result.state === 'REJECTED') {
        forgetRecovery(owner, uploadId);
        message(uploadId, 'Trusted processing rejected this image.');
      } else
        message(
          uploadId,
          'Still unconfirmed. Retain this operation ID for operator reconciliation.',
        );
    } catch (error) {
      message(uploadId, catalogMessage(error));
    } finally {
      setBusy(null);
    }
  };
  return (
    <section className="surface media-pending">
      <div className="media-section-header">
        <div>
          <h2>Pending upload recovery</h2>
          <p>
            Reopen a ticket with the exact original file. Never overwrite an
            existing object.
          </p>
        </div>
        <Button
          variant="secondary"
          busy={query.isFetching}
          busyLabel="Checking…"
          onClick={() => void query.refetch()}
        >
          Check pending
        </Button>
      </div>
      {query.isError && <p role="alert">{catalogMessage(query.error)}</p>}
      {query.isPending && <p role="status">Checking pending uploads…</p>}
      {query.data && tickets.length === 0 && (
        <p>No pending uploads for this account.</p>
      )}
      {begins.map((marker) => (
        <div key={marker.operationId} className="media-recovery-notice">
          <strong>
            Upload ticket response unconfirmed: {marker.displayName}
          </strong>
          <small className="catalog-id">Operation {marker.operationId}</small>
          <p>
            Reselect the original file to check and retry the same operation ID.
          </p>
          <label className="button button-secondary">
            Reselect original file
            <input
              className="media-file-hidden"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy === marker.operationId}
              onChange={(event) => void resumeBegin(marker, event)}
            />
          </label>
          {messages[marker.operationId] && (
            <p role="status">{messages[marker.operationId]}</p>
          )}
        </div>
      ))}
      {orphaned.map((marker) => (
        <div key={marker.uploadId} className="media-recovery-notice">
          <strong>Unconfirmed upload: {marker.displayName}</strong>
          <small className="catalog-id">Ticket {marker.uploadId}</small>
          {marker.finalizeOperationId ? (
            <>
              <small className="catalog-id">
                Operation {marker.finalizeOperationId}
              </small>
              <Button
                variant="secondary"
                disabled={busy === marker.uploadId}
                onClick={() =>
                  void reconcileOrphan(
                    marker.uploadId,
                    marker.finalizeOperationId!,
                  )
                }
              >
                Check trusted status
              </Button>
            </>
          ) : (
            <p>
              The ticket is no longer pending. Request operator reconciliation.
            </p>
          )}
          {messages[marker.uploadId] && (
            <p role="status">{messages[marker.uploadId]}</p>
          )}
        </div>
      ))}
      <ul className="media-pending-list">
        {tickets.map((ticket) => {
          const expired =
            !ticket.expiresAt || Date.parse(ticket.expiresAt) <= now;
          return (
            <li key={ticket.uploadId}>
              <div>
                <strong>{ticket.displayName}</strong>
                <small className="catalog-id">{ticket.uploadId}</small>
                <span>
                  {ticket.state} ·{' '}
                  {expired ? 'Expired' : `Expires ${ticket.expiresAt}`}
                </span>
                {ticket.finalizeOperationId && (
                  <small className="catalog-id">
                    Finalize operation {ticket.finalizeOperationId}
                  </small>
                )}
                {messages[ticket.uploadId] && (
                  <p role="status">{messages[ticket.uploadId]}</p>
                )}
              </div>
              {!expired && ticket.state === 'ISSUED' && (
                <label>
                  Alternative text
                  <input
                    className="field"
                    maxLength={200}
                    value={altText[ticket.uploadId] ?? ticket.displayName}
                    onChange={(event) =>
                      setAltText((current) => ({
                        ...current,
                        [ticket.uploadId]: event.target.value,
                      }))
                    }
                  />
                </label>
              )}
              {!expired && ticket.objectGeneration && (
                <Button
                  variant="secondary"
                  disabled={busy === ticket.uploadId}
                  busy={busy === ticket.uploadId}
                  busyLabel="Checking…"
                  onClick={() =>
                    void finalize(ticket, ticket.objectGeneration!)
                  }
                >
                  {ticket.state === 'PROCESSING'
                    ? 'Reconcile and retry same operation'
                    : 'Finalize upload'}
                </Button>
              )}
              {!expired &&
                !ticket.objectGeneration &&
                ticket.state === 'ISSUED' && (
                  <label className="button button-secondary">
                    Reselect original file
                    <input
                      className="media-file-hidden"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={busy === ticket.uploadId}
                      onChange={(event) => void reselect(ticket, event)}
                    />
                  </label>
                )}
            </li>
          );
        })}
      </ul>
      {query.hasNextPage && (
        <Button
          variant="secondary"
          busy={query.isFetchingNextPage}
          busyLabel="Loading…"
          onClick={() => void query.fetchNextPage()}
        >
          More pending uploads
        </Button>
      )}
    </section>
  );
}
