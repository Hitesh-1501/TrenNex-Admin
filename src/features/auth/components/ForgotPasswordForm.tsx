import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { LoaderCircle } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Input } from '@/components/forms/fields';
import { useAuth } from '../hooks/useAuth';
import { resetSchema, type ResetValues } from '../schemas/auth.schema';
import { authErrorMessage, isUnknownAccountError } from '../utils/auth.errors';

export function ForgotPasswordForm() {
  const { sendReset } = useAuth();
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({ resolver: zodResolver(resetSchema) });
  const submit = handleSubmit(async ({ email }) => {
    setError('');
    try {
      await sendReset(email);
      setSent(true);
    } catch (cause) {
      if (isUnknownAccountError(cause)) setSent(true);
      else setError(authErrorMessage(cause, 'reset'));
    }
  });
  if (sent)
    return (
      <p role="status">
        If an account exists for that email, a reset link will be sent. Check
        your inbox.
      </p>
    );
  return (
    <>
      <p>Enter your account email to request a reset link.</p>
      <form className="auth-form" onSubmit={submit} noValidate>
        <label htmlFor="reset-email">Email address</label>
        <Input
          id="reset-email"
          type="email"
          autoComplete="email"
          placeholder="Enter your email address"
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? 'reset-email-error' : undefined}
          {...register('email')}
        />
        {errors.email && (
          <span
            className="auth-field-error"
            id="reset-email-error"
            role="alert"
          >
            {errors.email.message}
          </span>
        )}
        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}
        <button
          className="button button-primary auth-submit"
          type="submit"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <LoaderCircle className="auth-spinner" size={17} /> Sending…
            </>
          ) : (
            'Send reset link'
          )}
        </button>
      </form>
    </>
  );
}
