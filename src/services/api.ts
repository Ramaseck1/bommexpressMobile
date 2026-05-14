import {
  getMissions,
  getHistorique,
  getRevenus,
  getRevenusJour,
  getHistoriqueCommissions,
  getProfil,
} from './apiLivreur';


const BASE_URL = 'https://boomexpress-back-fnht.vercel.app/api';

 

// Storage du token
import AsyncStorage from '@react-native-async-storage/async-storage';

export const storage = {
  setToken: (token: string) => AsyncStorage.setItem('token', token),
  getToken: () => AsyncStorage.getItem('token'),
  removeToken: () => AsyncStorage.removeItem('token'),
  setUser: (user: any) => AsyncStorage.setItem('user', JSON.stringify(user)),
  getUser: async () => {
    const u = await AsyncStorage.getItem('user');
    return u ? JSON.parse(u) : null;
  },

setMissions:   (data: any[]) => AsyncStorage.setItem('cache_missions', JSON.stringify(data)),
  getMissions:   async () => { const d = await AsyncStorage.getItem('cache_missions'); return d ? JSON.parse(d) : []; },
  setHistorique: (data: any[]) => AsyncStorage.setItem('cache_historique', JSON.stringify(data)),
  getHistorique: async () => { const d = await AsyncStorage.getItem('cache_historique'); return d ? JSON.parse(d) : []; },
  setFinances:   (data: any)   => AsyncStorage.setItem('cache_finances', JSON.stringify(data)),
  getFinances:   async () => { const d = await AsyncStorage.getItem('cache_finances'); return d ? JSON.parse(d) : null; },
  setFinancesJour: (data: any) => AsyncStorage.setItem('cache_finances_jour', JSON.stringify(data)),
  getFinancesJour: async () => { const d = await AsyncStorage.getItem('cache_finances_jour'); return d ? JSON.parse(d) : null; },
  setCommissions: (data: any[]) => AsyncStorage.setItem('cache_commissions', JSON.stringify(data)),
  getCommissions: async () => { const d = await AsyncStorage.getItem('cache_commissions'); return d ? JSON.parse(d) : []; },

  clear: () => AsyncStorage.multiRemove([
    'token', 'user',
    'cache_missions', 'cache_historique',
    'cache_finances', 'cache_finances_jour', 'cache_commissions',
  ]),};


  export const prechargerCacheApresLogin = async () => {
  try {
    const [missions, historique, finances, financesJour, commissions, profil] =
      await Promise.allSettled([
        getMissions(),
        getHistorique(),
        getRevenus(),
        getRevenusJour(),
        getHistoriqueCommissions(),
        getProfil(),
      ]);

    if (missions.status === 'fulfilled')    await storage.setMissions(missions.value);
    if (historique.status === 'fulfilled')  await storage.setHistorique(historique.value);
    if (finances.status === 'fulfilled')    await storage.setFinances(finances.value);
    if (financesJour.status === 'fulfilled') await storage.setFinancesJour(financesJour.value);
    if (commissions.status === 'fulfilled') await storage.setCommissions(commissions.value);
    if (profil.status === 'fulfilled')      await storage.setUser(profil.value);
  } catch (e) {
    console.log('[Cache] Préchargement partiel :', e);
  }
};
// Types
export interface RegisterPayload {
  nom: string;
  prenom: string;
  telephone: string;
  password: string;
  adresse?: string;
}

export interface LoginPayload {
  telephone: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user: { id: string; nom: string; prenom: string; role: string };
}
// Fetch wrapper
const apiFetch = async (
  endpoint: string,
  options: RequestInit = {}
): Promise<any> => {
  const token = await storage.getToken();

  const res = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Erreur serveur');
  return data;
};

// Auth API
export const authAPI = {
  registerLivreur: (payload: RegisterPayload): Promise<AuthResponse> =>
    apiFetch('/auth/register/livreur', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  loginLivreur: (payload: LoginPayload): Promise<AuthResponse> =>
    apiFetch('/auth/login/livreur', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

     getUser: (): Promise<any> =>
    apiFetch('/auth/me', {
      method: 'GET',
    }),

     updateUser: (payload: UpdateUserPayload): Promise<any> =>
    apiFetch('/auth/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  logout: () => storage.clear(),
};

export interface UpdateUserPayload {
  nom?: string;
  prenom?: string;
  telephone?: string;
  email?: string;
  adresse?: string;
}

 

// ─── À AJOUTER dans api.ts ─────────────────────────────────────────────────
// Coller ces méthodes dans le fichier api.ts existant

// Types
export interface PasswordResetRequestPayload {
  identifier: string; // téléphone ou email
}

export interface PasswordResetVerifyPayload {
  identifier: string;
  code: string;
}

export interface PasswordResetConfirmPayload {
  identifier: string;
  newPassword: string;
  confirmPassword: string;
}

// API
export const passwordResetAPI = {
  // Étape 1 : Demande de code
  requestCode: (payload: PasswordResetRequestPayload): Promise<{ message: string }> =>
    apiFetch('/auth/password-reset/request', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Étape 2 : Vérification du code
  verifyCode: (payload: PasswordResetVerifyPayload): Promise<{ message: string }> =>
    apiFetch('/auth/password-reset/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Étape 3 : Nouveau mot de passe
  confirmReset: (payload: PasswordResetConfirmPayload): Promise<{ message: string }> =>
    apiFetch('/auth/password-reset/confirm', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};