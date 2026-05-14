import { useState } from 'react';
import { authAPI, storage, RegisterPayload, LoginPayload } from '@/services/api';
import { useRouter } from 'expo-router';

export const useAuth = () => {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

 const register = async (payload: RegisterPayload) => {
  setLoading(true);
  setError('');

  try {
    const res = await authAPI.registerLivreur(payload);

    await storage.setToken(res.token);
    await storage.setUser(res.user);

           router.replace('/(tabs)/home');

  } catch (e: any) {
    setError(e.message);
   } finally {
    setLoading(false);
  }
};

  const login = async (payload: LoginPayload) => {
    setLoading(true);
    setError('');
    try {
      const res = await authAPI.loginLivreur(payload);
      await storage.setToken(res.token);
      await storage.setUser(res.user);
      router.replace('/(tabs)/home');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    await authAPI.logout();
    router.replace('/login');
  };

  return { login, register, logout, loading, error };
};