import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PendingMedia } from '../components/PendingMedia';
import { readRecovery, rememberRecovery } from '../utils/media-upload';

const mocks = vi.hoisted(() => ({
  items: [] as unknown[],
  operation: vi.fn(),
  finalize: vi.fn(),
  transfer: vi.fn(),
  confirmed: vi.fn(),
  refetch: vi.fn(),
}));
vi.mock('../hooks/useMedia', () => ({
  usePendingMedia: () => ({
    data: { pages: [{ result: { items: mocks.items } }] },
    isPending: false,
    isError: false,
    isFetching: false,
    hasNextPage: false,
    isFetchingNextPage: false,
    refetch: mocks.refetch,
  }),
}));
vi.mock('../services/media.service', () => ({
  getMediaOperation: mocks.operation,
  finalizeMedia: mocks.finalize,
  transferMedia: mocks.transfer,
  beginMedia: vi.fn(),
}));

const owner = 'admin:1:catalog,media';
const uploadId = `upl_${'b'.repeat(24)}`;
const finalizeOperationId = crypto.randomUUID();
const ticket = {
  uploadId,
  state: 'PROCESSING',
  storagePath: `admin-media/pending/admin/${uploadId}/original`,
  expectedContentType: 'image/png',
  byteLength: 4,
  sha256: 'a'.repeat(64),
  grantVersion: 1,
  beginOperationId: crypto.randomUUID(),
  displayName: 'Copper',
  objectGeneration: '123',
  finalizeOperationId,
  finalizeAltText: 'Copper image',
  expiresAt: '2099-01-01T00:00:00.000Z',
  createdAt: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  mocks.items = [ticket];
  mocks.refetch.mockResolvedValue({
    data: { pages: [{ result: { items: mocks.items } }] },
  });
  mocks.operation.mockResolvedValue({
    result: {
      state: 'COMMITTED',
      action: 'FINALIZE',
      assetId: `med_${'c'.repeat(24)}`,
    },
  });
  rememberRecovery(owner, {
    uploadId,
    sha256: ticket.sha256,
    contentType: ticket.expectedContentType,
    byteLength: ticket.byteLength,
    displayName: ticket.displayName,
    expiresAt: ticket.expiresAt,
    objectGeneration: '123',
    finalizeOperationId,
    altText: 'Copper image',
  });
});

describe('pending media recovery', () => {
  it('reconciles a completed finalize after refresh without sending another mutation', async () => {
    render(<PendingMedia owner={owner} onConfirmed={mocks.confirmed} />);
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Reconcile and retry same operation',
      }),
    );
    await waitFor(() => expect(readRecovery(owner)).toEqual([]));
    expect(mocks.operation).toHaveBeenCalledWith(finalizeOperationId);
    expect(mocks.finalize).not.toHaveBeenCalled();
    expect(mocks.confirmed).toHaveBeenCalledOnce();
  });

  it('retains an unconfirmed operation and never issues a new finalize ID', async () => {
    mocks.items = [];
    mocks.operation.mockResolvedValue({ result: { state: 'UNCONFIRMED' } });
    render(<PendingMedia owner={owner} onConfirmed={mocks.confirmed} />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Check trusted status' }),
    );
    await waitFor(() =>
      expect(screen.getByText(/Still unconfirmed/)).toBeTruthy(),
    );
    expect(readRecovery(owner)[0].finalizeOperationId).toBe(
      finalizeOperationId,
    );
    expect(mocks.finalize).not.toHaveBeenCalled();
  });

  it('blocks transfer actions on an expired ticket', () => {
    mocks.items = [
      {
        ...ticket,
        state: 'ISSUED',
        objectGeneration: null,
        finalizeOperationId: null,
        expiresAt: '2000-01-01T00:00:00.000Z',
      },
    ];
    render(<PendingMedia owner={owner} onConfirmed={mocks.confirmed} />);
    expect(screen.getByText('ISSUED · Expired')).toBeTruthy();
    expect(
      screen.getByRole('region', { name: 'Expired upload tickets' }),
    ).toBeTruthy();
    expect(screen.getByText(/No recoverable pending uploads/)).toBeTruthy();
    expect(screen.queryByText('Reselect original file')).toBeNull();
    expect(mocks.transfer).not.toHaveBeenCalled();
  });

  it('checks the trusted BEGIN of an expired ticket without clearing recovery evidence', async () => {
    mocks.items = [
      {
        ...ticket,
        state: 'ISSUED',
        objectGeneration: null,
        finalizeOperationId: null,
        expiresAt: '2000-01-01T00:00:00.000Z',
      },
    ];
    mocks.operation.mockResolvedValue({
      result: { state: 'COMMITTED', action: 'BEGIN', assetId: null },
    });
    render(<PendingMedia owner={owner} onConfirmed={mocks.confirmed} />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Check trusted status' }),
    );
    await waitFor(() =>
      expect(
        screen.getByText(/ticket expired and cannot be resumed/),
      ).toBeTruthy(),
    );
    expect(mocks.operation).toHaveBeenCalledWith(ticket.beginOperationId);
    expect(readRecovery(owner)[0]?.uploadId).toBe(uploadId);
    expect(mocks.transfer).not.toHaveBeenCalled();
    expect(mocks.finalize).not.toHaveBeenCalled();
  });

  it('does not call a cached empty pending response a terminal ticket outcome', async () => {
    sessionStorage.clear();
    mocks.items = [];
    rememberRecovery(owner, {
      uploadId,
      sha256: ticket.sha256,
      contentType: ticket.expectedContentType,
      byteLength: ticket.byteLength,
      displayName: ticket.displayName,
      expiresAt: ticket.expiresAt,
    });
    render(<PendingMedia owner={owner} onConfirmed={mocks.confirmed} />);
    expect(
      screen.getByText(/absent from the last pending response/),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Check pending' }));
    await waitFor(() => expect(mocks.refetch).toHaveBeenCalledOnce());
    expect(readRecovery(owner)[0]?.uploadId).toBe(uploadId);
  });
});
