import { AuthLayout } from '@/layouts/AuthLayout';

export function AuthorizationLoading() {
  return (
    <AuthLayout>
      <span className="eyebrow">SECURE ADMIN ACCESS</span>
      <h2>Verifying administrator access…</h2>
      <p role="status">
        The workspace will open after the server confirms your permissions.
      </p>
    </AuthLayout>
  );
}
