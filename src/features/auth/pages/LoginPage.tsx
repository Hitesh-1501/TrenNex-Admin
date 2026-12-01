import { Navigate } from 'react-router';
import { AuthLayout } from '@/layouts/AuthLayout';
import { LoginForm } from '../components/LoginForm';
import { useAuth } from '../hooks/useAuth';

export function LoginPage() {
  const { session } = useAuth();
  if (session.status === 'authorization-pending')
    return <Navigate to="/authorization-pending" replace />;
  return (
    <AuthLayout>
      <span className="eyebrow">SECURE ADMIN ACCESS</span>
      <h2>Welcome to the studio.</h2>
      <p>Sign in with your administrator account.</p>
      <LoginForm />
    </AuthLayout>
  );
}
