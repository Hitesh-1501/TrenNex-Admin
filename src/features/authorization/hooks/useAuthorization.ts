import { useContext } from 'react';
import { AuthorizationContext } from '../context/AuthorizationContext';

export function useAuthorization() {
  const value = useContext(AuthorizationContext);
  if (!value) throw new Error('AuthorizationProvider is required.');
  return value;
}
