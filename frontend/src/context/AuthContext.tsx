import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, setAuthToken } from '../lib/api';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, role?: 'USER' | 'ADMIN') => Promise<void>;
  logout: () => void;
  markEmailVerified: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const STORAGE_KEY = 'event-ticket-auth';

interface StoredAuth {
  user: User;
  token: string;
}

function loadStoredAuth(): StoredAuth | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredAuth) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const stored = loadStoredAuth();
    if (stored) {
      setUser(stored.user);
      setToken(stored.token);
      setAuthToken(stored.token);
    }
    setIsLoading(false);
  }, []);

  function persist(nextUser: User, nextToken: string) {
    setUser(nextUser);
    setToken(nextToken);
    setAuthToken(nextToken);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ user: nextUser, token: nextToken }));
  }

  async function login(email: string, password: string) {
    const { data } = await api.post('/auth/login', { email, password });
    persist(data.user, data.token);
  }

  async function register(email: string, password: string, role?: 'USER' | 'ADMIN') {
    const { data } = await api.post('/auth/register', { email, password, role });
    persist(data.user, data.token);
  }

  function logout() {
    setUser(null);
    setToken(null);
    setAuthToken(null);
    localStorage.removeItem(STORAGE_KEY);
  }

  function markEmailVerified() {
    setUser((current) => {
      if (!current || !token) return current;
      const nextUser = { ...current, emailVerified: true };
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ user: nextUser, token }));
      return nextUser;
    });
  }

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, register, logout, markEmailVerified }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
