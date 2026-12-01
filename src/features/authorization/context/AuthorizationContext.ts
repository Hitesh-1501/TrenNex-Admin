import { createContext } from 'react';
import type { AuthorizationContextValue } from '../types/authorization.types';

export const AuthorizationContext =
  createContext<AuthorizationContextValue | null>(null);
