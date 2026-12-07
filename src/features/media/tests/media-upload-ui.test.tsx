import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MediaUpload } from '../components/MediaUpload';
import { readRecovery } from '../utils/media-upload';

const mocks = vi.hoisted(() => ({
  begin: vi.fn(),
  transfer: vi.fn(),
  finalize: vi.fn(),
  operation: vi.fn(),
  confirmed: vi.fn(),
  cancel: vi.fn(),
}));
vi.mock('../services/media.service', () => ({
  beginMedia: mocks.begin,
  transferMedia: mocks.transfer,
  finalizeMedia: mocks.finalize,
  getMediaOperation: mocks.operation,
}));
vi.mock('../utils/media-upload', async (original) => ({
  ...(await original<typeof import('../utils/media-upload')>()),
  fileSha256: vi.fn(async () => 'a'.repeat(64)),
}));

const owner = 'admin:1:catalog,media';
const uploadId = `upl_${'b'.repeat(24)}`;
const ticket = {
  uploadId,
  storagePath: `admin-media/pending/admin/${uploadId}/original`,
  expiresAt: '2099-01-01T00:00:00.000Z',
  expectedContentType: 'image/png',
  byteLength: 4,
  sha256: 'a'.repeat(64),
  grantVersion: 1,
};

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
  mocks.begin.mockResolvedValue({ result: ticket });
  mocks.transfer.mockImplementation(async (_file, _ticket, progress) => {
    progress(60);
    return {
      task: { cancel: mocks.cancel, pause: vi.fn(), resume: vi.fn() },
      generation: Promise.resolve('123'),
    };
  });
  mocks.finalize.mockResolvedValue({ result: { state: 'COMMITTED' } });
  mocks.operation.mockResolvedValue({
    result: {
      state: 'COMMITTED',
      action: 'FINALIZE',
      assetId: `med_${'c'.repeat(24)}`,
    },
  });
});

function selectFiles(...files: File[]) {
  const input = screen.getByLabelText('Choose images or drop them here');
  fireEvent.change(input, { target: { files } });
}

describe('media upload queue', () => {
  it('shows transfer separately from trusted approval and clears only a committed marker', async () => {
    render(<MediaUpload owner={owner} onConfirmed={mocks.confirmed} />);
    selectFiles(new File(['data'], 'Copper.png', { type: 'image/png' }));
    await waitFor(() =>
      expect(screen.getByText(/approved · 100%/)).toBeTruthy(),
    );
    expect(mocks.transfer).toHaveBeenCalledWith(
      expect.any(File),
      ticket,
      expect.any(Function),
      expect.any(Function),
    );
    expect(mocks.finalize).toHaveBeenCalledWith(
      expect.objectContaining({
        uploadId,
        objectGeneration: '123',
        altText: 'Copper',
      }),
    );
    expect(mocks.confirmed).toHaveBeenCalledOnce();
    expect(readRecovery(owner)).toEqual([]);
  });

  it('keeps an uncertain finalize operation until the trusted status confirms it', async () => {
    mocks.finalize.mockRejectedValueOnce(new Error('lost response'));
    render(<MediaUpload owner={owner} onConfirmed={mocks.confirmed} />);
    selectFiles(new File(['data'], 'Copper.png', { type: 'image/png' }));
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Check trusted status' }),
      ).toBeTruthy(),
    );
    const marker = readRecovery(owner)[0];
    expect(marker.finalizeOperationId).toBeTruthy();
    expect(marker.objectGeneration).toBe('123');
    fireEvent.click(
      screen.getByRole('button', { name: 'Check trusted status' }),
    );
    await waitFor(() => expect(readRecovery(owner)).toEqual([]));
    expect(mocks.operation).toHaveBeenCalledWith(marker.finalizeOperationId);
    expect(mocks.confirmed).toHaveBeenCalledOnce();
  });

  it('runs at most two file jobs concurrently', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    mocks.begin.mockImplementation(async () => {
      await gate;
      return { result: ticket };
    });
    render(<MediaUpload owner={owner} onConfirmed={mocks.confirmed} />);
    selectFiles(
      new File(['data'], 'One.png', { type: 'image/png' }),
      new File(['data'], 'Two.png', { type: 'image/png' }),
      new File(['data'], 'Three.png', { type: 'image/png' }),
    );
    await waitFor(() => expect(mocks.begin).toHaveBeenCalledTimes(2));
    release();
    await waitFor(() => expect(mocks.begin).toHaveBeenCalledTimes(3));
  });

  it('cancels an active transfer when protected media UI unmounts', async () => {
    mocks.transfer.mockResolvedValue({
      task: { cancel: mocks.cancel, pause: vi.fn(), resume: vi.fn() },
      generation: new Promise<string>(() => undefined),
    });
    const view = render(
      <MediaUpload owner={owner} onConfirmed={mocks.confirmed} />,
    );
    selectFiles(new File(['data'], 'Copper.png', { type: 'image/png' }));
    await waitFor(() => expect(mocks.transfer).toHaveBeenCalledOnce());
    view.unmount();
    await waitFor(() => expect(mocks.cancel).toHaveBeenCalledOnce());
    expect(readRecovery(owner)[0]?.uploadId).toBe(uploadId);
  });
});
