import { useSyncExternalStore } from 'react';

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  role: 'User' | 'Admin';
  roleCode: 'user' | 'admin';
  status: string;
  statusCode: 'active' | 'banned' | 'deleted';
  authProvider: string;
  notifyInApp: boolean;
  notifyEmail: boolean;
}

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

export interface Session extends SessionTokens {
  user: SessionUser;
}

const KEY = 'taskflow.session';
let current: Session | null = load();
const listeners = new Set<() => void>();

function load(): Session | null {
  for (const storage of [localStorage, sessionStorage]) {
    try {
      const raw = storage.getItem(KEY);
      if (raw) return JSON.parse(raw) as Session;
    } catch {
      storage.removeItem(KEY);
    }
  }
  return null;
}

function emit() {
  listeners.forEach(listener => listener());
}

/** remember = true: lưu localStorage (giữ sau khi đóng trình duyệt), false: sessionStorage. */
export function setSession(session: Session, remember?: boolean) {
  const useLocal = remember ?? localStorage.getItem(KEY) !== null;
  localStorage.removeItem(KEY);
  sessionStorage.removeItem(KEY);
  (useLocal ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(session));
  current = session;
  emit();
}

export function updateSessionUser(user: SessionUser) {
  if (current) setSession({ ...current, user });
}

export function clearSession() {
  localStorage.removeItem(KEY);
  sessionStorage.removeItem(KEY);
  current = null;
  emit();
}

export const getSession = () => current;

export function useSession() {
  return useSyncExternalStore(
    listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}
