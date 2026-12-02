import type { AdminSession } from '@/features/authorization';
import { getStagingFirebaseFunctions } from '@/lib/firebase/functions';
import {
  dashboardResponseSchema,
  type DashboardResponse,
} from '../schemas/dashboard.schema';
import {
  DashboardFailure,
  type DashboardOptions,
} from '../types/dashboard.types';
import { validateDashboardSections } from '../utils/dashboard';

function classify(error: unknown): DashboardFailure {
  if (error instanceof DashboardFailure) return error;
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String(error.code)
      : '';
  if (code === 'functions/unauthenticated')
    return new DashboardFailure('expired');
  if (code === 'functions/permission-denied')
    return new DashboardFailure('denied');
  if (code === 'functions/invalid-argument')
    return new DashboardFailure('invalid-argument');
  if (typeof navigator !== 'undefined' && navigator.onLine === false)
    return new DashboardFailure('offline');
  return new DashboardFailure('unavailable');
}

/** SDK-managed Auth and App Check; no client identity or permission data is sent. */
export async function fetchAdminDashboard(
  session: AdminSession,
  options: DashboardOptions,
  signal: AbortSignal,
  raw: Record<string, unknown> = import.meta.env,
): Promise<DashboardResponse> {
  if (signal.aborted) throw new DashboardFailure('unavailable');
  let data: unknown;
  try {
    const { functions, sdk } = await getStagingFirebaseFunctions(raw);
    if (signal.aborted) throw new DashboardFailure('unavailable');
    data = (
      await sdk.httpsCallable<DashboardOptions, unknown>(
        functions,
        'getAdminDashboard',
        { timeout: 60000 },
      )(options)
    ).data;
  } catch (error) {
    throw classify(error);
  }
  if (signal.aborted) throw new DashboardFailure('unavailable');
  const parsed = dashboardResponseSchema.safeParse(data);
  if (
    !parsed.success ||
    !validateDashboardSections(parsed.data, session, options)
  )
    throw new DashboardFailure('invalid-response');
  return parsed.data;
}
