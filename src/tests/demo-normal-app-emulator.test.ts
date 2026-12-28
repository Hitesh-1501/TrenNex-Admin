import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { getStagingFirebaseAuth } from '@/lib/firebase/auth';
import { createAuthorizationClient } from '@/features/authorization/services/authorization.service';
import { fetchAdminDashboard } from '@/features/dashboard/services/dashboard.service';
import { listOrders } from '@/features/orders/services/orders.service';
import { listReviews } from '@/features/reviews/services/reviews.service';

const enabled = process.env.TRENNEX_DEMO_WEB_INTEGRATION === '1';
const raw = {
  DEV: true,
  VITE_PREVIEW_MODE: 'emulator',
  VITE_FIREBASE_PROJECT_ID: 'demo-trennex',
  VITE_FIREBASE_APP_CHECK_ENABLED: 'false',
  VITE_FIREBASE_APP_CHECK_DEBUG: 'false',
};
let signOut: (() => Promise<void>) | undefined;

beforeAll(() => {
  if (!enabled) return;
  for (const [key, value] of Object.entries(raw))
    vi.stubEnv(key, String(value));
});
afterAll(async () => {
  await signOut?.();
  vi.unstubAllEnvs();
});

it.skipIf(!enabled)(
  'uses normal Web auth, authorization, dashboard, Orders and Reviews services on demo-trennex',
  async () => {
    const { auth, sdk } = await getStagingFirebaseAuth(raw);
    signOut = () => sdk.signOut(auth);
    const user = (
      await sdk.signInWithEmailAndPassword(
        auth,
        'demo-admin@example.test',
        'demo-local-password-123',
      )
    ).user;
    const session = await (
      await createAuthorizationClient(raw)
    ).verify(user.uid);
    expect(session.scopes).toContain('orders');
    expect(session.scopes).toContain('reviews');
    const dashboard = await fetchAdminDashboard(
      session,
      { days: 7, lowStockThreshold: 5 },
      new AbortController().signal,
      raw,
    );
    expect(dashboard.schemaVersion).toBe(3);
    expect((await listOrders({ limit: 10 })).schemaVersion).toBe(1);
    expect((await listReviews({ limit: 10 })).schemaVersion).toBe(1);
  },
  120000,
);
