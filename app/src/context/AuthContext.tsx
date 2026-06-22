// 인증/온보딩 상태 — secure-store 부트스트랩 + signIn/signOut/setUser.

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { UserPublic } from '@sharelove/shared';

import { api } from '../api/endpoints';
import { setUnauthorizedHandler } from '../api/client';
import { stopLocationTracking } from '../services/locationTracking';
import {
  stopPushListener,
  unregisterForPushAsync,
} from '../services/notifications';
import { clearPurchaseIdentity } from '../services/purchases';
import { clearTokens, getAccessToken, getRefreshToken, saveTokens } from '../storage/tokenStore';

type Status = 'loading' | 'signedOut' | 'signedIn';

interface SignInResult {
  ok: boolean;
  message?: string;
}

interface AuthState {
  status: Status;
  user: UserPublic | null;
  signInWithIdToken: (idToken: string) => Promise<SignInResult>;
  signOut: () => Promise<void>;
  setUser: (user: UserPublic) => void;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }): JSX.Element {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUserState] = useState<UserPublic | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [access, refresh] = await Promise.all([getAccessToken(), getRefreshToken()]);
        if (access === null && refresh === null) {
          if (active) setStatus('signedOut');
          return;
        }
        const res = await api.getMe();
        if (!active) return;
        if (res.ok) {
          setUserState(res.data);
          setStatus('signedIn');
          return;
        }
        await clearTokens();
      } catch {
        await clearTokens();
      }
      if (active) setStatus('signedOut');
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void stopLocationTracking();
      stopPushListener();
      void clearPurchaseIdentity();
      setUserState(null);
      setStatus('signedOut');
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const value = useMemo<AuthState>(() => {
    const signInWithIdToken = async (idToken: string): Promise<SignInResult> => {
      const res = await api.verifyPhone(idToken);
      if (!res.ok) return { ok: false, message: res.error.message };
      await saveTokens(res.data.tokens);
      setUserState(res.data.user);
      setStatus('signedIn');
      return { ok: true };
    };

    const signOut = async (): Promise<void> => {
      await stopLocationTracking();
      await unregisterForPushAsync();
      await clearPurchaseIdentity();
      await clearTokens();
      setUserState(null);
      setStatus('signedOut');
    };

    const setUser = (next: UserPublic): void => setUserState(next);

    return { status, user, signInWithIdToken, signOut, setUser };
  }, [status, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (ctx === undefined) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
