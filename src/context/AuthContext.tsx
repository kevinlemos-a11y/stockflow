import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { api, setAuthToken } from '../services/api';
import { CompanyProfile, UserProfile } from '../types/inventory';

interface AuthContextValue {
  loading: boolean;
  user: UserProfile | null;
  company: CompanyProfile | null;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    companyName: string;
    cnpj?: string;
    segment?: string;
    phone?: string;
    userName: string;
    email: string;
    password: string;
    seedSampleData?: boolean;
  }) => Promise<void>;
  logout: () => Promise<void>;
  updateCompanyState: (company: CompanyProfile) => void;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [company, setCompany] = useState<CompanyProfile | null>(null);

  const refreshSession = useCallback(async () => {
    try {
      const data = await api.auth.me();
      setUser(data.user);
      setCompany(data.company);
    } catch {
      setUser(null);
      setCompany(null);
      setAuthToken(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.auth.login({ email, password });
    setAuthToken(res.token);
    setUser(res.user);
    setCompany(res.company);
  }, []);

  const register = useCallback(
    async (payload: {
      companyName: string;
      cnpj?: string;
      segment?: string;
      phone?: string;
      userName: string;
      email: string;
      password: string;
      seedSampleData?: boolean;
    }) => {
      const res = await api.auth.register(payload);
      setAuthToken(res.token);
      setUser(res.user);
      setCompany(res.company);
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await api.auth.logout();
    } finally {
      setAuthToken(null);
      setUser(null);
      setCompany(null);
    }
  }, []);

  const updateCompanyState = useCallback((nextCompany: CompanyProfile) => {
    setCompany(nextCompany);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        loading,
        user,
        company,
        login,
        register,
        logout,
        updateCompanyState,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider.');
  }
  return ctx;
}
