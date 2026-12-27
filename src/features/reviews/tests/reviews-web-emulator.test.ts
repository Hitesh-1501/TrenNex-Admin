import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  connectAuthEmulator,
  initializeAuth,
  inMemoryPersistence,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import {
  connectFunctionsEmulator,
  getFunctions,
  httpsCallable,
} from 'firebase/functions';
import {
  getReview,
  listReviews,
  moderateReview,
  reconcileReview,
} from '../services/reviews.service';

let functions: ReturnType<typeof getFunctions>;
vi.mock('@/lib/firebase/functions', () => ({
  getStagingFirebaseFunctions: async () => ({
    functions,
    sdk: { httpsCallable },
  }),
}));
let app: ReturnType<typeof initializeApp>;
let auth: ReturnType<typeof initializeAuth>;
const enabled = process.env.TRENNEX_REVIEW_WEB_EMULATOR_TEST === '1';
beforeAll(() => {
  if (!enabled) return;
  if (
    process.env.GCLOUD_PROJECT !== 'demo-trennex' ||
    process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080' ||
    process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099' ||
    !process.env.TRENNEX_REVIEW_TEST_EMAIL ||
    !process.env.TRENNEX_REVIEW_TEST_PASSWORD ||
    !process.env.TRENNEX_REVIEW_TEST_ID
  )
    throw Error('Guarded demo emulator required');
  app = initializeApp(
    {
      projectId: 'demo-trennex',
      apiKey: 'demo-trennex',
      authDomain: 'demo-trennex.firebaseapp.com',
      appId: '1:123:web:demo',
    },
    'reviews-emulator',
  );
  auth = initializeAuth(app, { persistence: inMemoryPersistence });
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  functions = getFunctions(app, 'asia-south1');
  connectFunctionsEmulator(functions, '127.0.0.1', 5001);
});
afterAll(async () => {
  if (app) await deleteApp(app);
});
describe('real Web SDK review moderation on guarded demo emulators', () => {
  it.skipIf(!enabled)(
    'validates list, detail, action and reconciliation',
    async () => {
      await signInWithEmailAndPassword(
        auth,
        process.env.TRENNEX_REVIEW_TEST_EMAIL!,
        process.env.TRENNEX_REVIEW_TEST_PASSWORD!,
      );
      const id = process.env.TRENNEX_REVIEW_TEST_ID!;
      const list = await listReviews({ status: 'PENDING', limit: 25 });
      expect(list.result.reviews.some((value) => value.reviewId === id)).toBe(
        true,
      );
      const detail = await getReview(id);
      expect(detail.result.allowedActions).toContain('REJECT_REVIEW');
      const operationId = `web_review_${crypto.randomUUID().replaceAll('-', '')}`;
      const request = {
        reviewId: id,
        action: 'REJECT_REVIEW' as const,
        reasonCode: 'IRRELEVANT' as const,
        expectedRevision: detail.result.revision,
        operationId,
      };
      const committed = await moderateReview(request);
      expect(committed.result.moderationStatus).toBe('REJECTED');
      expect((await reconcileReview(operationId)).result).toEqual({
        outcome: 'COMMITTED',
        result: committed.result,
      });
    },
    30_000,
  );
});
