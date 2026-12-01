import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { Input } from '@/components/forms/fields';
import { useAuth } from '../hooks/useAuth';
import { authErrorMessage } from '../utils/auth.errors';
import { loginSchema, type LoginValues } from '../schemas/auth.schema';

export function LoginForm() {
  const { session, signIn } = useAuth();
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });
  const submit = handleSubmit(async ({ email, password }) => {
    setError('');
    try {
      await signIn(email, password);
    } catch (cause) {
      setError(authErrorMessage(cause, 'sign-in'));
    }
  });
  return (
    <form className="auth-form" onSubmit={submit} noValidate>
      <label htmlFor="admin-email">Email address</label>
      <Input
        id="admin-email"
        type="email"
        autoComplete="username"
        placeholder="Enter your email address"
        aria-invalid={!!errors.email}
        aria-describedby={errors.email ? 'email-error' : undefined}
        {...register('email')}
      />
      {errors.email && (
        <span className="auth-field-error" id="email-error" role="alert">
          {errors.email.message}
        </span>
      )}
      <label htmlFor="admin-password">Password</label>
      <div className="auth-password">
        <Input
          id="admin-password"
          type={visible ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="Enter your password"
          aria-invalid={!!errors.password}
          aria-describedby={errors.password ? 'password-error' : undefined}
          {...register('password')}
        />
        <button
          type="button"
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
        >
          <span aria-hidden="true">
            {visible ? <EyeOff size={17} /> : <Eye size={17} />}
          </span>
        </button>
      </div>
      {errors.password && (
        <span className="auth-field-error" id="password-error" role="alert">
          {errors.password.message}
        </span>
      )}
      <Link className="auth-forgot" to="/forgot-password">
        Forgot password?
      </Link>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      <button
        className="button button-primary auth-submit"
        type="submit"
        disabled={isSubmitting || session.status === 'authenticating'}
      >
        {isSubmitting ? (
          <>
            <LoaderCircle className="auth-spinner" size={17} /> Signing in…
          </>
        ) : (
          'Sign in'
        )}
      </button>
    </form>
  );
}
