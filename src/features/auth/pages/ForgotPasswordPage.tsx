import { ArrowLeft } from 'lucide-react';
import { Link, Navigate } from 'react-router';
import { AuthLayout } from '@/layouts/AuthLayout';
import { ForgotPasswordForm } from '../components/ForgotPasswordForm';
import { useAuth } from '../hooks/useAuth';

export function ForgotPasswordPage() {
  const { session } = useAuth();
  if (session.status === 'authorization-pending')
    return <Navigate to="/authorization-pending" replace />;
  return (
    <AuthLayout>
      <span className="eyebrow">SECURE ADMIN ACCESS</span>
      <h2>Reset your password.</h2>
      <ForgotPasswordForm />
      <Link className="auth-return" to="/login">
        <ArrowLeft size={16} /> Return to sign in
      </Link>
    </AuthLayout>
  );
}
