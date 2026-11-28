import { createContext } from 'react';

import type { RequestOptions } from '../services/api';
import type { StaffProfile } from '../types/models';

/**
 * Admin session: token and profile of the signed-in administrator. The context lives
 * apart from the provider because Fast Refresh needs component files to export
 * components only.
 */

export type SessionState = 'restaurando' | 'sin_sesion' | 'activa';

export type SessionValue = {
  state: SessionState;
  profile: StaffProfile | null;
  /** Why the last session ended (expired, disabled account...). */
  message: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Request with the session token. A 401 ends the session. */
  request: <T>(path: string, options?: Omit<RequestOptions, 'token'>) => Promise<T>;
  token: string | null;
  /** Message for the confirmation toast after a saved change. */
  toast: string | null;
  notify: (message: string) => void;
  clearToast: () => void;
};

export const SessionContext = createContext<SessionValue | null>(null);
