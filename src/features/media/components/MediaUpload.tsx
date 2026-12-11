import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import type { UploadTask } from 'firebase/storage';
import { Button } from '@/components/ui/button';
import { CatalogFailure } from '@/lib/catalog/catalog';
import {
  beginMedia,
  finalizeMedia,
  getMediaOperation,
  transferMedia,
  type FinalizeMedia,
} from '../services/media.service';
import {
  displayNameFor,
  fileSha256,
  forgetBegin,
  forgetRecovery,
  readBegins,
  rememberBegin,
  rememberRecovery,
  validateMediaFile,
} from '../utils/media-upload';

type Stage =
  | 'queued'
  | 'hashing'
  | 'ticket'
  | 'transferring'
  | 'paused'
  | 'processing'
  | 'approved'
  | 'rejected'
  | 'cancelled'
  | 'uncertain'
  | 'error';
type Job = {
  id: string;
  file: File;
  preview: string;
  stage: Stage;
  progress: number;
  error?: string;
  uploadId?: string;
  operationId?: string;
};

function failureMessage(error: unknown) {
  if (error instanceof CatalogFailure) {
    if (error.kind === 'denied' || error.kind === 'expired')
      return 'Administrator access changed. Sign in again before continuing.';
    if (error.kind === 'validation')
      return 'The server rejected this file or its metadata.';
    if (error.kind === 'restricted')
      return 'This ticket expired or its prerequisites changed.';
    if (error.kind === 'conflict')
      return 'Processing is still in flight. Reconcile the same operation.';
  }
  return 'The result is uncertain. Check trusted status before retrying this operation.';
}

function definitiveTransferDenial(error: unknown) {
  const code =
    error && typeof error === 'object' && 'code' in error ? error.code : null;
  return code === 'storage/unauthorized' || code === 'storage/unauthenticated';
}

export function MediaUpload({
  owner,
  onConfirmed,
  onTicketCreated,
}: {
  owner: string;
  onConfirmed: () => void | Promise<void>;
  onTicketCreated?: () => void | Promise<void>;
}) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [notice, setNotice] = useState('');
  const [dragging, setDragging] = useState(false);
  const tasks = useRef(new Map<string, UploadTask>());
  const previews = useRef(new Set<string>());
  const cancelled = useRef(new Set<string>());
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    const activeTasks = tasks.current;
    const activePreviews = previews.current;
    return () => {
      alive.current = false;
      activeTasks.forEach((task) => task.cancel());
      activePreviews.forEach((url) => URL.revokeObjectURL(url));
      activePreviews.clear();
    };
  }, [owner]);
  const update = (id: string, change: Partial<Job>) => {
    if (alive.current)
      setJobs((current) =>
        current.map((job) => (job.id === id ? { ...job, ...change } : job)),
      );
  };
  const run = async (job: Job) => {
    const { id, file } = job;
    let awaitingTransfer = false;
    try {
      update(id, { stage: 'hashing' });
      const sha256 = await fileSha256(file);
      if (cancelled.current.has(id) || !alive.current) return;
      const existing = readBegins(owner).find(
        (item) =>
          item.sha256 === sha256 &&
          item.contentType === file.type &&
          item.byteLength === file.size &&
          item.displayName === displayNameFor(file.name),
      );
      const beginOperationId = existing?.operationId ?? crypto.randomUUID();
      update(id, { stage: 'ticket', operationId: beginOperationId });
      rememberBegin(owner, {
        operationId: beginOperationId,
        sha256,
        contentType: file.type,
        byteLength: file.size,
        displayName: displayNameFor(file.name),
      });
      const begun = (
        await beginMedia({
          operationId: beginOperationId,
          contentType: file.type as 'image/jpeg' | 'image/png' | 'image/webp',
          byteLength: file.size,
          sha256,
          displayName: displayNameFor(file.name),
        })
      ).result;
      forgetBegin(owner, beginOperationId);
      rememberRecovery(owner, {
        uploadId: begun.uploadId,
        beginOperationId,
        sha256,
        contentType: file.type,
        byteLength: file.size,
        displayName: displayNameFor(file.name),
        expiresAt: begun.expiresAt,
      });
      void onTicketCreated?.();
      update(id, { uploadId: begun.uploadId });
      if (Date.parse(begun.expiresAt) <= Date.now())
        throw new Error(
          'The original upload ticket expired. Use pending recovery or request operator reconciliation.',
        );
      if (cancelled.current.has(id) || !alive.current) return;
      update(id, { stage: 'transferring' });
      let transfer: Awaited<ReturnType<typeof transferMedia>>;
      try {
        transfer = await transferMedia(
          file,
          begun,
          (progress) => update(id, { progress }),
          () => alive.current && !cancelled.current.has(id),
        );
      } catch {
        // No upload task was created. The ticket remains recoverable, but this
        // local setup failure is not an uncertain backend mutation.
        update(id, {
          stage: 'error',
          error:
            'Transfer could not start. Keep this ticket and use pending upload recovery.',
        });
        return;
      }
      if (!alive.current || cancelled.current.has(id)) {
        transfer.task.cancel();
        return;
      }
      tasks.current.set(id, transfer.task);
      awaitingTransfer = true;
      const objectGeneration = await transfer.generation;
      awaitingTransfer = false;
      tasks.current.delete(id);
      if (cancelled.current.has(id) || !alive.current) return;
      const operationId = crypto.randomUUID();
      const input: FinalizeMedia = {
        operationId,
        uploadId: begun.uploadId,
        objectGeneration,
        altText: displayNameFor(file.name),
      };
      rememberRecovery(owner, {
        uploadId: begun.uploadId,
        beginOperationId,
        sha256,
        contentType: file.type,
        byteLength: file.size,
        displayName: displayNameFor(file.name),
        expiresAt: begun.expiresAt,
        objectGeneration,
        finalizeOperationId: operationId,
        altText: input.altText,
      });
      update(id, { stage: 'processing', operationId });
      const finalized = (await finalizeMedia(input)).result;
      if (!alive.current) return;
      if (finalized.state === 'COMMITTED') {
        forgetRecovery(owner, begun.uploadId);
        update(id, { stage: 'approved', progress: 100 });
        void onConfirmed();
      } else {
        forgetRecovery(owner, begun.uploadId);
        update(id, {
          stage: 'rejected',
          error: 'Trusted processing rejected this image.',
        });
      }
    } catch (error) {
      tasks.current.delete(id);
      if (cancelled.current.has(id) || !alive.current) return;
      if (awaitingTransfer && definitiveTransferDenial(error)) {
        update(id, {
          stage: 'error',
          error:
            'Storage denied this transfer. Keep the ticket; check its grant and expiry before retrying the same file.',
        });
        return;
      }
      update(id, { stage: 'uncertain', error: failureMessage(error) });
    }
  };
  const addFiles = (files: FileList | File[]) => {
    const selected = Array.from(files).slice(0, 10);
    if (!selected.length) return;
    if (selected.length < files.length)
      setNotice('Choose at most 10 files per batch.');
    const valid: Job[] = selected.map((file) => {
      const error = validateMediaFile(file);
      const preview = error ? '' : URL.createObjectURL(file);
      if (preview) previews.current.add(preview);
      return {
        id: crypto.randomUUID(),
        file,
        preview,
        stage: error ? 'error' : 'queued',
        progress: 0,
        error: error ?? undefined,
      };
    });
    setJobs((current) => [...current, ...valid]);
    const queue = valid.filter((job) => job.stage === 'queued');
    let next = 0;
    const worker = async () => {
      while (next < queue.length) await run(queue[next++]);
    };
    void Promise.all(Array.from({ length: Math.min(2, queue.length) }, worker));
  };
  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) addFiles(event.target.files);
    event.target.value = '';
  };
  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    addFiles(event.dataTransfer.files);
  };
  const cancel = (job: Job) => {
    cancelled.current.add(job.id);
    tasks.current.get(job.id)?.cancel();
    tasks.current.delete(job.id);
    update(job.id, {
      stage: 'cancelled',
      error: 'Transfer cancelled. The ticket will expire.',
    });
  };
  const reconcile = async (job: Job) => {
    if (!job.operationId || !job.uploadId) return;
    try {
      const result = (await getMediaOperation(job.operationId)).result;
      if (result.state === 'COMMITTED' && result.action === 'FINALIZE') {
        forgetRecovery(owner, job.uploadId);
        update(job.id, { stage: 'approved', error: undefined });
        void onConfirmed();
      } else if (result.state === 'COMMITTED' && result.action === 'BEGIN') {
        void onTicketCreated?.();
        update(job.id, {
          stage: 'error',
          error:
            'Ticket creation is confirmed. Reselect the original file in pending upload recovery.',
        });
      } else if (result.state === 'REJECTED') {
        forgetRecovery(owner, job.uploadId);
        update(job.id, {
          stage: 'rejected',
          error: 'Trusted processing rejected this image.',
        });
      } else
        update(job.id, {
          stage: 'uncertain',
          error:
            'Still unconfirmed. Keep the original operation ID and use pending recovery.',
        });
    } catch (error) {
      update(job.id, { error: failureMessage(error) });
    }
  };
  return (
    <section className="surface media-upload" aria-label="Upload media">
      <div className="media-section-header">
        <div>
          <h2>Upload media</h2>
          <p>
            JPEG, PNG or WebP · up to 10 MiB each · two transfers at a time.
          </p>
        </div>
      </div>
      <div
        className={`media-dropzone${dragging ? ' is-dragging' : ''}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <label htmlFor="media-files">Choose images or drop them here</label>
        <input
          id="media-files"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={onFileChange}
        />
      </div>
      {notice && <p role="status">{notice}</p>}
      <ul className="media-transfer-list" aria-live="polite">
        {jobs.map((job) => (
          <li key={job.id}>
            {job.preview && <img src={job.preview} alt="" />}
            <div>
              <strong>{job.file.name}</strong>
              <p>
                {job.stage === 'processing'
                  ? 'Upload complete · trusted image processing…'
                  : `${job.stage} · ${job.progress}% transferred`}
              </p>
              {job.error && <p role="alert">{job.error}</p>}
              {job.operationId && job.stage === 'uncertain' && (
                <small className="catalog-id">
                  Operation {job.operationId}
                </small>
              )}
            </div>
            {job.stage === 'transferring' && (
              <>
                <Button
                  variant="secondary"
                  onClick={() => {
                    tasks.current.get(job.id)?.pause();
                    update(job.id, { stage: 'paused' });
                  }}
                >
                  Pause
                </Button>
                <Button variant="secondary" onClick={() => cancel(job)}>
                  Cancel
                </Button>
              </>
            )}
            {job.stage === 'paused' && (
              <>
                <Button
                  variant="secondary"
                  onClick={() => {
                    tasks.current.get(job.id)?.resume();
                    update(job.id, { stage: 'transferring' });
                  }}
                >
                  Resume
                </Button>
                <Button variant="secondary" onClick={() => cancel(job)}>
                  Cancel
                </Button>
              </>
            )}
            {job.stage === 'uncertain' && job.uploadId && (
              <Button variant="secondary" onClick={() => void reconcile(job)}>
                Check trusted status
              </Button>
            )}
            {job.stage === 'uncertain' && !job.uploadId && (
              <p>
                Refresh this page and use pending upload recovery with the
                original operation ID.
              </p>
            )}
            {['queued', 'hashing', 'ticket'].includes(job.stage) && (
              <Button variant="secondary" onClick={() => cancel(job)}>
                Cancel
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
