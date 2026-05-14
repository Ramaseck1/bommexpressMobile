// services/apiLivreur.ts
import AsyncStorage from "@react-native-async-storage/async-storage";

const BASE_URL = "https://boomexpress-back-fnht.vercel.app/api/livreur";

export interface Livreur {
  id: number;
  userId: number;
  disponible: boolean;
  latActuelle?: number;
  lngActuelle?: number;
  commissionDue?: number;
  derniereActivite?: string;
  user: { id: number; nom: string; prenom: string; email: string; telephone?: string };
}

export interface Mission {
  id: number;
  statut: string;
  dateLivraison?: string;
  commande: {
    id: number;
    montant: number;
    commission: number;
    client: {
      id: number;
      nom: string;
      prenom: string;
      telephone: string;
      adresse: string;
      adresseLivraison: string;
      telephoneDestinataire: string;
    };
  };
}

export interface Livraison {
  id: number;
  commandeId: number;
  livreurId: number;
  statut: string;
  dateLivraison?: string;
  destinationLat?: number;
  destinationLng?: number;
  commande?: Mission;
}

export interface AccepterMissionResponse {
  livraison: Livraison;
  navigation: {
    route: { type: "LineString"; coordinates: [number, number][] };
    etapes: Array<{ instruction: string; distance: number; duree: number; coordonnees: { lat: number; lng: number } }>;
    eta: string;
    resume: { distanceKm: string; dureeMinutes: number; eta: string; nombreEtapes: number; alerte: string | null };
    destination: { lat: number; lng: number };
  } | null;
}

export interface NavigationInstruction {
  instruction: string;
  distanceProchainVirage: number;
  eta: string;
  instructionVocale: string;
}

export interface ETAResponse {
  eta: string;
  distanceRestanteMetres: number;
  dureeRestanteSecondes: number;
  congestionsDetectees: boolean;
}

export interface PaiementCommission {
  id: number;
  livreurId: number;
  montant: number;
  statut: string;
}

export interface DetailCommission {
  livraisonId: number;
  commandeId: number;
  montant: number;
  commission: number;
  dateLivraison?: string;
  commissionPayee: boolean;
}

export interface RevenusJourResponse {
  totalBrutJour: number;
  totalCommissionJour: number;
  netJour: number;
  nombreLivraisons: number;
  detailCommissions: DetailCommission[];
}

export interface RevenusResponse {
  totalBrut: number;
  totalCommission: number;
  net: number;
}

export interface HistoriqueItem {
  id: number;
  statut: string;
  dateLivraison?: string;
  commande?: {
    id: number;
    montant: number;
    adresseLivraison?: string;
    createdAt?: string;
    client?: {
      id: number;
      nom: string;
      prenom: string;
      telephone: string;
      adresse: string;
      adresseLivraison: string;
      telephoneDestinataire?: string;
      createdAt?: string;
    };
  };
}

export interface JourCommission {
  date: string;
  totalBrut: number;
  totalCommission: number;
  net: number;
  nombreLivraisons: number;
  commissionPayee: boolean;
  commissionPartielle: boolean;
}

export interface ProfilLivreur {
  id: number;
  nom: string;
  prenom: string;
  email: string;
  telephone?: string;
  livreur: {
    id: number;
    disponible: boolean;
    commissionDue?: number;
    profilValide: boolean; // ✅ ajoute ce champ

    estBloque?: boolean;
    latActuelle?: number;
    lngActuelle?: number;
  } | null;
}

// ─── Auth token ───────────────────────────────────────────────────────────────

const getToken = async (): Promise<string | null> => AsyncStorage.getItem("token");

// ─── Requete generique ────────────────────────────────────────────────────────

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = await getToken();
  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: "Erreur reseau" }));
    throw new Error(err.error || `HTTP ${response.status}`);
  }
  return response.json();
}

// ─── Profil ───────────────────────────────────────────────────────────────────

export const getProfil = (): Promise<ProfilLivreur> => request<ProfilLivreur>("/profil");

// ─── Disponibilite ────────────────────────────────────────────────────────────

export const toggleDisponibilite = (): Promise<Livreur> =>
  request<Livreur>("/disponibilite", { method: "PUT" });

// ─── Missions ─────────────────────────────────────────────────────────────────

export const getMissions = (): Promise<Mission[]> => request<Mission[]>("/missions");

export const accepterMission = (
  commandeId: number,
  position?: { lat: number; lng: number }
): Promise<AccepterMissionResponse> =>
  request<AccepterMissionResponse>("/missions/accepter", {
    method: "POST",
    body: JSON.stringify({ commandeId, ...(position ?? {}) }),
  });

// ─── Navigation ───────────────────────────────────────────────────────────────
// IMPORTANT : le backend /navigation/demarrer appelle guiderVersCollecteService
// qui retourne { route: RouteInfo, resume, destination, phase, livraison }
// RouteInfo = { geometry: GeoJSON, etapes, distanceTotale, dureeTotale, eta, congestionsDetectees }
// Donc res.route est un RouteInfo COMPLET, pas un GeoJSON direct.

// apiLivreur.ts
export interface NavigationResponse {
  livraison: any;
  phase: string;
  collecteCoords: { lat: number; lng: number };  // ← était "destination", corrigé
  resume: {
    distanceKm: string;
    dureeMinutes: number;
    eta: string;
    nombreEtapes: number;
    alerte: string | null;
  };
  route: {
    geometry: {
      type: "LineString";
      coordinates: [number, number][];
    };
    etapes: Array<{
      instruction: string;
      distance: number;
      duree: number;
      coordonnees: { lat: number; lng: number };
    }>;
    distanceTotale: number;
    dureeTotale: number;
    eta: string;
    congestionsDetectees: boolean;
  };
}

export const demarrerNavigation = (
  livraisonId: number,
  position: { lat: number; lng: number }
): Promise<NavigationResponse> =>
  request<NavigationResponse>("/navigation/demarrer", {
    method: "POST",
    body: JSON.stringify({ livraisonId, lat: position.lat, lng: position.lng }),
  });

export const getInstruction = (
  livraisonId: number,
  position: { lat: number; lng: number }
): Promise<NavigationInstruction> =>
  request<NavigationInstruction>(
    `/navigation/${livraisonId}/instruction?lat=${position.lat}&lng=${position.lng}`
  );

export const getETA = (
  livraisonId: number,
  position: { lat: number; lng: number }
): Promise<ETAResponse> =>
  request<ETAResponse>(
    `/navigation/${livraisonId}/eta?lat=${position.lat}&lng=${position.lng}`
  );

export const geocoderAdresse = (adresse: string): Promise<{ lat: number; lng: number }> =>
  request(`/navigation/geocode?adresse=${encodeURIComponent(adresse)}`);

// ─── Livraison ────────────────────────────────────────────────────────────────
// IMPORTANT : le backend /livraison/demarrer appelle demarrerNavigationService
// qui retourne { livraison, navigationLivraison: { route: geometry GeoJSON, ... } }
// Ici route = geometry GeoJSON DIRECT (navigationPhase2.route.geometry)
// Donc res.navigationLivraison.route.coordinates donne les coordonnees.

export interface DemarrerLivraisonResponse {
  livraison: Livraison;
  navigationLivraison: {
    phase: string;
    // route = GeoJSON LineString direct (coordinates accessibles directement)
    route: {
      type: "LineString";
      coordinates: [number, number][];
    };
    etapes: any[];
    eta: string;
    resume: {
      distanceKm: string;
      dureeMinutes: number;
      eta: string;
      nombreEtapes: number;
      alerte: string | null;
    };
    destination: { lat: number; lng: number };
  };
}

export const demarrerLivraison = (
  livraisonId: number,
  position?: { lat: number; lng: number }
): Promise<DemarrerLivraisonResponse> =>
  request<DemarrerLivraisonResponse>("/livraison/demarrer", {
    method: "POST",
    body: JSON.stringify({
      livraisonId,
      ...(position ? { lat: position.lat, lng: position.lng } : {}),
    }),
  });

export const confirmerLivraison = (livraisonId: number): Promise<Livraison> =>
  request<Livraison>("/livraison/confirmer", {
    method: "POST",
    body: JSON.stringify({ livraisonId }),
  });

export const annulerMission = (livraisonId: number): Promise<Livraison> =>
  request<Livraison>("/missions/annuler", {
    method: "POST",
    body: JSON.stringify({ livraisonId }),
  });

// ─── Historique & Revenus ─────────────────────────────────────────────────────

export const getHistorique = (): Promise<HistoriqueItem[]> =>
  request<HistoriqueItem[]>("/historique");

export const getRevenus = (): Promise<RevenusResponse> =>
  request<RevenusResponse>("/revenus");

export const getRevenusJour = (): Promise<RevenusJourResponse> =>
  request<RevenusJourResponse>("/revenus/jour");

export const getHistoriqueCommissions = (): Promise<JourCommission[]> =>
  request<JourCommission[]>("/commissions/historique");

export const getHistoriquePaiements = (): Promise<PaiementCommission[]> =>
  request<PaiementCommission[]>("/paiements/historique");


