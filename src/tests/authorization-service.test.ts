import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getStagingFirebaseAuth, type StagingAuth } from '@/lib/firebase/auth';
import {
  getStagingFirebaseFunctions,
  type StagingFunctions,
} from '@/lib/firebase/functions';
import {
  AuthorizationFailure,
  createAuthorizationClient,
} from '@/features/authorization/services/authorization.service';

vi.mock('@/lib/firebase/auth', () => ({ getStagingFirebaseAuth: vi.fn() }));
vi.mock('@/lib/firebase/functions', () => ({
  getStagingFirebaseFunctions: vi.fn(),
}));

const session = {
  schemaVersion: 1,
  uid: 'admin-1',
  role: 'admin',
  scopes: ['catalog', 'orders'],
  grantVersion: 2,
  verifiedAt: 1700000000000,
};
const callable = vi.fn();
const tokenListener = vi.fn(
  (_auth: unknown, _listener: (user: { uid: string } | null) => void) => {
    void _auth;
    void _listener;
    return vi.fn();
  },
);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getStagingFirebaseAuth).mockResolvedValue({
    auth: {},
    sdk: {
      onIdTokenChanged: tokenListener,
    },
  } as unknown as StagingAuth);
  vi.mocked(getStagingFirebaseFunctions).mockResolvedValue({
    functions: {},
    sdk: {
      httpsCallable: vi.fn(() => callable),
    },
  } as unknown as StagingFunctions);
});

describe('trusted session response boundary', () => {
  it('calls the named endpoint without client UID or scopes and validates the response', async () => {
    callable.mockResolvedValue({ data: session });
    const client = await createAuthorizationClient({
      VITE_PREVIEW_MODE: 'staging',
    });
    await expect(client.verify('admin-1')).resolves.toEqual(session);
    expect(callable).toHaveBeenCalledWith({});
  });

  it('fails closed on malformed, excessive or mismatched responses', async () => {
    const client = await createAuthorizationClient({});
    for (const data of [
      { ...session, uid: 'someone-else' },
      { ...session, role: 'customer' },
      { ...session, scopes: ['catalog', 'catalog'] },
      { ...session, scopes: ['catalog', 'wildcard'] },
      { ...session, grantVersion: 0 },
      { ...session, secret: 'extra' },
    ]) {
      callable.mockResolvedValueOnce({ data });
      await expect(client.verify('admin-1')).rejects.toMatchObject({
        kind: 'denied',
      });
    }
  });

  it('distinguishes denial, expiration and unavailable service without exposing raw errors', async () => {
    const client = await createAuthorizationClient({});
    for (const [code, kind] of [
      ['functions/permission-denied', 'denied'],
      ['functions/unauthenticated', 'expired'],
      ['functions/deadline-exceeded', 'unavailable'],
      ['functions/unavailable', 'unavailable'],
    ]) {
      callable.mockRejectedValueOnce({
        code,
        message: 'private server detail',
      });
      await expect(client.verify('admin-1')).rejects.toMatchObject({ kind });
    }
    expect(new AuthorizationFailure('denied').message).not.toContain('private');
  });

  it('subscribes to meaningful token changes and cleans up', async () => {
    const client = await createAuthorizationClient({});
    const changed = vi.fn();
    const stop = client.subscribeTokenChanges('admin-1', changed);
    const observer = tokenListener.mock.calls[0][1] as (
      user: { uid: string } | null,
    ) => void;
    observer({ uid: 'admin-1' }); // initial event
    observer({ uid: 'other' });
    observer({ uid: 'admin-1' });
    expect(changed).toHaveBeenCalledTimes(1);
    stop();
  });
});
