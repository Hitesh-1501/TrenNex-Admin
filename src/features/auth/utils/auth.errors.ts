type FirebaseErrorLike = { code?: unknown };

export function authErrorMessage(
  error: unknown,
  action: 'sign-in' | 'reset' | 'sign-out',
): string {
  const code =
    typeof error === 'object' && error !== null
      ? (error as FirebaseErrorLike).code
      : null;
  if (code === 'auth/network-request-failed')
    return 'Network connection failed. Check your connection and try again.';
  if (code === 'auth/too-many-requests')
    return 'Too many attempts. Please wait before trying again.';
  if (code === 'auth/operation-not-allowed')
    return 'Email and password sign-in is unavailable. Contact the administrator.';
  if (action === 'sign-in')
    return 'Unable to sign in. Check your email and password and try again.';
  if (action === 'reset')
    return 'Unable to send the reset request right now. Please try again later.';
  return 'Unable to sign out right now. Please try again.';
}

export function isUnknownAccountError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null
      ? (error as FirebaseErrorLike).code
      : null;
  return code === 'auth/user-not-found';
}
