// hooks/useDeliveryNavigation.ts
// ✅ Phase persistante (AsyncStorage) — survit au retour en arrière
// ✅ TTS corrigé — parle vraiment à chaque instruction et recalcul
// ✅ Recalcul fluide et automatique (seuil 40m, délai 6s)
// ✅ Segments colorés : vert=libre / jaune=ralenti / rouge=bloqué

import { useState, useCallback, useRef, useEffect } from "react";
import * as Location from "expo-location";
import * as Speech from "expo-speech";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  demarrerNavigation as apiDemarrerNavigation,
  demarrerLivraison as apiDemarrerLivraison,
  confirmerLivraison as apiConfirmerLivraison,
  getInstruction,
  getETA,
} from "@/services/apiLivreur";

// -----------------------------------------------------------------------------
// TYPES
// -----------------------------------------------------------------------------
export type Coordonnees = { lat: number; lng: number };

export type DirectionFleche =
  | "tout_droit" | "gauche" | "droite"
  | "gauche_leger" | "droite_leger"
  | "demi_tour" | "rond_point" | "arrivee";

export type PhaseNavigation = "collecte" | "livraison" | "terminee";

// Segment coloré pour affichage trafic sur la carte
export type SegmentRoute = {
  coords: { latitude: number; longitude: number }[];
  couleur: string;
};

export interface NavigationState {
  phase: PhaseNavigation;
  routeGeometry: [number, number][] | null;
  segmentsRoute: SegmentRoute[];
  positionActuelle: Coordonnees | null;
  heading: number;
  instructionCourante: string;
  directionCourante: DirectionFleche;
  distanceProchainVirage: number;
  distanceRestante: number;
  dureeRestante: number;
  vitesse: number;
  eta: Date | null;
  progress: number;
  chargement: boolean;
  erreur: string | null;
  congestionsDetectees: boolean;
  navigationTerminee: boolean;
  adresseDestination: string;
  recalculEnCours: boolean;
}

// -----------------------------------------------------------------------------
// CONSTANTES
// -----------------------------------------------------------------------------
const GOOGLE_BASE = "https://maps.googleapis.com/maps/api";
const SEUIL_DEVIATION_METRES = 40;
const DELAI_RECALCUL_MS = 6000;
const FENETRE_RECHERCHE = 40;
const CLE_PHASE = "nav_phase";

// Couleurs trafic
const COULEUR_LIBRE    = "#22c55e"; // vert   — route dégagée
const COULEUR_RALENTI  = "#eab308"; // jaune  — trafic modéré (+20%)
const COULEUR_BLOQUE   = "#ef4444"; // rouge  — embouteillage (+50%)

// -----------------------------------------------------------------------------
// DÉCODEUR POLYLINE GOOGLE → [lng, lat][]
// -----------------------------------------------------------------------------
const decoderPolyline = (encoded: string): [number, number][] => {
  const coords: [number, number][] = [];
  let index = 0, lat = 0, lng = 0;
  while (index < encoded.length) {
    let b: number, shift = 0, result = 0;
    do { b = encoded.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    shift = 0; result = 0;
    do { b = encoded.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;
    coords.push([lng / 1e5, lat / 1e5]);
  }
  return coords;
};

// -----------------------------------------------------------------------------
// CONSTRUCTION SEGMENTS COLORÉS
// Chaque step Google Directions a sa durée normale et avec trafic
// -----------------------------------------------------------------------------
const construireSegments = (
  legs: any[],
  fallbackCoords: [number, number][]
): SegmentRoute[] => {
  if (!legs?.length) {
    return [{
      coords: fallbackCoords.map(([lng, lat]) => ({ latitude: lat, longitude: lng })),
      couleur: COULEUR_LIBRE,
    }];
  }

  const segments: SegmentRoute[] = [];

  for (const leg of legs) {
    for (const step of (leg.steps ?? [])) {
      const dureeNormale = step.duration?.value ?? 0;
      const dureeTrafic  = step.duration_in_traffic?.value ?? dureeNormale;
      const ratio = dureeNormale > 0 ? dureeTrafic / dureeNormale : 1;

      let couleur = COULEUR_LIBRE;
      if (ratio >= 1.5)      couleur = COULEUR_BLOQUE;
      else if (ratio >= 1.2) couleur = COULEUR_RALENTI;

      const stepCoords = decoderPolyline(step.polyline?.points ?? "");
      if (stepCoords.length >= 2) {
        segments.push({
          coords: stepCoords.map(([lng, lat]) => ({ latitude: lat, longitude: lng })),
          couleur,
        });
      }
    }
  }

  if (segments.length === 0) {
    return [{
      coords: fallbackCoords.map(([lng, lat]) => ({ latitude: lat, longitude: lng })),
      couleur: COULEUR_LIBRE,
    }];
  }

  return segments;
};

// -----------------------------------------------------------------------------
// HELPERS EXPORTS
// -----------------------------------------------------------------------------
export const formaterDistance = (metres: number) =>
  metres < 1000 ? `${Math.round(metres)} m` : `${(metres / 1000).toFixed(1)} km`;

export const formaterDuree = (secondes: number) => {
  const minutes = Math.round(secondes / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
};

const infererDirection = (instruction: string): DirectionFleche => {
  const txt = instruction.toLowerCase();
  if (txt.includes("demi-tour") || txt.includes("demi tour")) return "demi_tour";
  if (txt.includes("rond-point") || txt.includes("giratoire"))  return "rond_point";
  if (txt.includes("arrivée") || txt.includes("arrivee") || txt.includes("destination")) return "arrivee";
  if (txt.includes("légèrement à gauche") || txt.includes("léger gauche")) return "gauche_leger";
  if (txt.includes("légèrement à droite") || txt.includes("léger droite")) return "droite_leger";
  if (txt.includes("gauche")) return "gauche";
  if (txt.includes("droite")) return "droite";
  return "tout_droit";
};

const extraireCoordonnees = (raw: any): [number, number][] | null => {
  if (!raw) return null;
  if (raw.geometry?.type === "LineString" && Array.isArray(raw.geometry?.coordinates)) return raw.geometry.coordinates;
  if (raw.type === "LineString" && Array.isArray(raw.coordinates)) return raw.coordinates;
  if (Array.isArray(raw) && Array.isArray(raw[0])) return raw;
  if (Array.isArray(raw.coordinates)) return raw.coordinates;
  return null;
};

const distanceMetres = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const R = 6371e3;
  const φ1 = (lat1 * Math.PI) / 180, φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180, Δλ = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(Δφ/2)**2 + Math.cos(φ1)*Math.cos(φ2)*Math.sin(Δλ/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
};

const trouverIndexLePlusProche = (coords: [number, number][], position: Coordonnees, dernierIndex = 0) => {
  let meilleurIndex = dernierIndex, meilleureDistance = Infinity;
  const debut = Math.max(0, dernierIndex - 2), fin = Math.min(coords.length - 1, dernierIndex + FENETRE_RECHERCHE);
  for (let i = debut; i <= fin; i++) {
    const [lng, lat] = coords[i];
    const d = distanceMetres(position.lat, position.lng, lat, lng);
    if (d < meilleureDistance) { meilleureDistance = d; meilleurIndex = i; }
  }
  return meilleurIndex;
};

const calculerDeviation = (coords: [number, number][], position: Coordonnees, closestIdx: number, fenetre = 6): number => {
  const debut = Math.max(0, closestIdx - fenetre), fin = Math.min(coords.length - 2, closestIdx + fenetre);
  let minDist = Infinity;
  for (let i = debut; i <= fin; i++) {
    const ax = coords[i][0], ay = coords[i][1], bx = coords[i+1][0], by = coords[i+1][1];
    const px = position.lng, py = position.lat, dx = bx-ax, dy = by-ay;
    const lenSq = dx*dx + dy*dy;
    const dist = lenSq < 1e-14
      ? Math.sqrt((px-ax)**2 + (py-ay)**2) * 111_320
      : Math.sqrt((ax + Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/lenSq))*dx - px)**2 + (ay + Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/lenSq))*dy - py)**2) * 111_320;
    if (dist < minDist) minDist = dist;
  }
  return minDist;
};

const rognerRoute = (coords: [number, number][], position: Coordonnees, idx: number, injectPosition = true): [number, number][] => {
  const suite = coords.slice(idx + 1);
  return injectPosition ? [[position.lng, position.lat], ...suite] : suite;
};

const obtenirPositionGPS = async (): Promise<Location.LocationObject> => {
  const last = await Location.getLastKnownPositionAsync({ maxAge: 10000, requiredAccuracy: 100 });
  if (last && Math.abs(last.coords.latitude) > 0.001 && Math.abs(last.coords.longitude) > 0.001) return last;
  return Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
};

// -----------------------------------------------------------------------------
// TTS ROBUSTE — fonctionne sur Android sans isSpeakingAsync
// -----------------------------------------------------------------------------
const parlerTexte = (texte: string) => {
  if (!texte?.trim()) return;
  try {
    Speech.stop();
    setTimeout(() => {
      Speech.speak(texte, {
        language: "fr-FR",
        rate: 0.85,
        pitch: 1.0,
        onError: (e) => console.warn("TTS error:", e),
      });
    }, 250); // petit délai pour laisser Speech.stop() s'exécuter
  } catch (e) {
    console.warn("TTS exception:", e);
  }
};

// -----------------------------------------------------------------------------
// HOOK PRINCIPAL
// -----------------------------------------------------------------------------
export const useDeliveryNavigation = ({
  livraisonId,
  livreurId,
  adresseCollecte,
  adresseLivraison,
  onConfirmer,
}: {
  livraisonId: number;
  livreurId: number;
  adresseCollecte: string;
  adresseLivraison: string;
  onConfirmer?: () => void;
}) => {
  const router = useRouter();

  const [state, setState] = useState<NavigationState>({
    phase: "collecte",
    routeGeometry: null,
    segmentsRoute: [],
    positionActuelle: null,
    heading: 0,
    instructionCourante: "",
    directionCourante: "tout_droit",
    distanceProchainVirage: 0,
    distanceRestante: 0,
    dureeRestante: 0,
    vitesse: 0,
    eta: null,
    progress: 0,
    chargement: false,
    erreur: null,
    congestionsDetectees: false,
    navigationTerminee: false,
    adresseDestination: adresseCollecte,
    recalculEnCours: false,
  });

  const watchRef              = useRef<Location.LocationSubscription | null>(null);
  const instructionTimerRef   = useRef<NodeJS.Timeout | null>(null);
  const routeMaitresseRef     = useRef<[number, number][] | null>(null);
  const destinationRef        = useRef<[number, number] | null>(null);
  const dernierIndexRef       = useRef(0);
  const recalculEnCoursRef    = useRef(false);
  const derniereRecalculRef   = useRef(0);
  const derniereInstructionRef = useRef("");
  const derniereSpeechRef     = useRef(0);

  // ---------------------------------------------------------------------------
  // PERSISTANCE PHASE — restaure la phase au retour sur l'écran
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!livraisonId) return;
    AsyncStorage.getItem(`${CLE_PHASE}_${livraisonId}`).then((saved) => {
      if (saved === "livraison" || saved === "terminee") {
        setState(s => ({
          ...s,
          phase: saved as PhaseNavigation,
          adresseDestination: saved === "livraison" ? adresseLivraison : adresseCollecte,
        }));
      }
    });
  }, [livraisonId]);

  // ---------------------------------------------------------------------------
  // TTS anti-spam
  // ---------------------------------------------------------------------------
  const parler = useCallback((texte: string, force = false) => {
    if (!texte?.trim()) return;
    const maintenant = Date.now();
    if (!force && maintenant - derniereSpeechRef.current < 5000) return;
    if (!force && derniereInstructionRef.current === texte) return;
    derniereInstructionRef.current = texte;
    derniereSpeechRef.current = maintenant;
    parlerTexte(texte);
  }, []);

  // ---------------------------------------------------------------------------
  // INIT ROUTE
  // ---------------------------------------------------------------------------
  const initialiserRoute = (coords: [number, number][]) => {
    routeMaitresseRef.current = coords;
    destinationRef.current = coords[coords.length - 1];
    dernierIndexRef.current = 0;
    recalculEnCoursRef.current = false;
    derniereRecalculRef.current = 0;
  };

  // ---------------------------------------------------------------------------
  // RECALCUL DIRECTIONS avec segments colorés
  // ---------------------------------------------------------------------------
  const recalculerItineraire = useCallback(
    async (position: Coordonnees, destination: [number, number]) => {
      if (recalculEnCoursRef.current) return;
      recalculEnCoursRef.current = true;
      derniereRecalculRef.current = Date.now();
      setState(s => ({ ...s, recalculEnCours: true }));

      try {
        const googleKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY;
        if (!googleKey) throw new Error("GOOGLE_MAPS_KEY manquant");

        const url =
          `${GOOGLE_BASE}/directions/json` +
          `?origin=${position.lat},${position.lng}` +
          `&destination=${destination[1]},${destination[0]}` +
          `&mode=driving&departure_time=now&traffic_model=best_guess&language=fr` +
          `&key=${googleKey}`;

        const data = await fetch(url).then(r => r.json());
        if (data.status !== "OK" || !data.routes?.length) throw new Error(`Directions: ${data.status}`);

        const route = data.routes[0];
        const coords = decoderPolyline(route.overview_polyline.points);
        if (!coords || coords.length < 2) throw new Error("Polyline vide");

        const segments = construireSegments(route.legs, coords);
        initialiserRoute(coords);

        const premiereEtape = route.legs?.[0]?.steps?.[0];
        const instruction = premiereEtape?.html_instructions
          ? premiereEtape.html_instructions.replace(/<[^>]*>/g, "")
          : "Continuez tout droit";

        const leg = route.legs[0];
        const dureeTotale = leg.duration_in_traffic?.value ?? leg.duration.value;
        const congestionsDetectees = dureeTotale > leg.duration.value * 1.2;

        setState(s => ({
          ...s,
          routeGeometry: coords,
          segmentsRoute: segments,
          distanceRestante: Math.round(leg.distance.value),
          dureeRestante: Math.round(dureeTotale),
          instructionCourante: instruction,
          directionCourante: infererDirection(instruction),
          eta: new Date(Date.now() + dureeTotale * 1000),
          congestionsDetectees,
          recalculEnCours: false,
        }));

        // ✅ Toujours parler lors d'un recalcul (force sans anti-spam)
        parlerTexte(`Itinéraire recalculé. ${instruction}`);

      } catch (e: any) {
        console.error("❌ Recalcul:", e.message);
        setState(s => ({ ...s, recalculEnCours: false }));
      } finally {
        recalculEnCoursRef.current = false;
      }
    },
    []
  );

  // ---------------------------------------------------------------------------
  // WATCH POSITION — fluide 800ms / 2m
  // ---------------------------------------------------------------------------
  const lancerWatchPosition = useCallback(() => {
    watchRef.current?.remove();
    Location.watchPositionAsync(
      { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 800, distanceInterval: 2 },
      (loc) => {
        if (Math.abs(loc.coords.latitude) < 0.001 || Math.abs(loc.coords.longitude) < 0.001) return;

        const position: Coordonnees = { lat: loc.coords.latitude, lng: loc.coords.longitude };
        const vitesse = loc.coords.speed != null ? Math.round(loc.coords.speed * 3.6) : 0;
        const heading = loc.coords.heading ?? 0;
        const route = routeMaitresseRef.current;

        let routeAffichee: [number, number][] | undefined;
        let progress = 0;

        if (route && route.length >= 2) {
          const idx = trouverIndexLePlusProche(route, position, dernierIndexRef.current);
          dernierIndexRef.current = idx;
          progress = Math.round((idx / (route.length - 1)) * 100);

          const deviation   = calculerDeviation(route, position, idx);
          const maintenant  = Date.now();
          const tempsDepuis = maintenant - derniereRecalculRef.current;
          const estSurRoute = deviation <= SEUIL_DEVIATION_METRES;

          if (!estSurRoute && destinationRef.current && !recalculEnCoursRef.current && tempsDepuis > DELAI_RECALCUL_MS) {
            recalculerItineraire(position, destinationRef.current);
          }

          routeAffichee = rognerRoute(route, position, idx, estSurRoute);
        }

        setState(s => ({
          ...s,
          positionActuelle: position,
          vitesse,
          heading,
          progress,
          ...(routeAffichee && routeAffichee.length >= 2 ? { routeGeometry: routeAffichee } : {}),
        }));
      }
    ).then(sub => { watchRef.current = sub; });
  }, [recalculerItineraire]);

  // ---------------------------------------------------------------------------
  // POLLING INSTRUCTION — toutes les 10s avec TTS
  // ---------------------------------------------------------------------------
  const lancerPollingInstruction = useCallback(() => {
    if (instructionTimerRef.current) clearInterval(instructionTimerRef.current);
    instructionTimerRef.current = setInterval(async () => {
      try {
        const loc = await Location.getLastKnownPositionAsync();
        if (!loc) return;
        const position = { lat: loc.coords.latitude, lng: loc.coords.longitude };

        const [instructionData, etaData] = await Promise.all([
          getInstruction(livraisonId, position),
          getETA(livraisonId, position),
        ]);

        if (instructionData?.instruction) {
          setState(s => ({
            ...s,
            instructionCourante: instructionData.instruction,
            directionCourante: infererDirection(instructionData.instruction),
            distanceProchainVirage: instructionData.distanceProchainVirage ?? 0,
          }));

          // TTS : parler si prochain virage proche
          const dist = instructionData.distanceProchainVirage ?? 0;
          if (dist > 0 && dist < 400) {
            const texteVocal = dist < 50
              ? instructionData.instruction
              : `Dans ${Math.round(dist)} mètres, ${instructionData.instruction.toLowerCase()}`;
            parler(texteVocal);
          }
        }

        if (etaData) {
          setState(s => ({
            ...s,
            distanceRestante:    etaData.distanceRestanteMetres ?? s.distanceRestante,
            dureeRestante:       etaData.dureeRestanteSecondes ?? s.dureeRestante,
            congestionsDetectees: etaData.congestionsDetectees ?? false,
            eta: etaData.eta ? new Date(etaData.eta) : s.eta,
          }));
        }
      } catch (e) {
        console.log("Polling error:", e);
      }
    }, 10000);
  }, [livraisonId, parler]);

  const demanderPermission = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") { setState(s => ({ ...s, erreur: "Permission GPS refusée" })); return false; }
    return true;
  };

  // ---------------------------------------------------------------------------
  // DÉMARRER NAVIGATION
  // ---------------------------------------------------------------------------
  const demarrerNavigation = useCallback(async () => {
    try {
      setState(s => ({ ...s, chargement: true, erreur: null }));
      if (!await demanderPermission()) return;

      const loc = await obtenirPositionGPS();
      const position = { lat: loc.coords.latitude, lng: loc.coords.longitude };

      const res = await apiDemarrerNavigation(livraisonId, position);
      const coords = extraireCoordonnees(res.route);
      if (!coords || coords.length < 2) throw new Error("Route introuvable");

      // Le backend retourne etapes, pas legs — on passe un tableau vide
      // pour que construireSegments fasse le fallback couleur verte
      const segments = construireSegments([], coords);
      initialiserRoute(coords);

      const instruction = res.route?.etapes?.[0]?.instruction ?? "Suivez l'itinéraire";

      setState(s => ({
        ...s,
        chargement: false,
        phase: "collecte",
        routeGeometry: coords,
        segmentsRoute: segments,
        positionActuelle: position,
        heading: loc.coords.heading ?? 0,
        distanceRestante: parseFloat(res.resume?.distanceKm ?? "0") * 1000,
        dureeRestante: (res.resume?.dureeMinutes ?? 0) * 60,
        eta: res.resume?.eta ? new Date(res.resume.eta) : null,
        instructionCourante: instruction,
        directionCourante: infererDirection(instruction),
        adresseDestination: adresseCollecte,
      }));

      parlerTexte(`Navigation démarrée. ${instruction}`);
      lancerWatchPosition();
      lancerPollingInstruction();
    } catch (e: any) {
      setState(s => ({ ...s, chargement: false, erreur: e.message ?? "Erreur navigation" }));
    }
  }, [livraisonId, adresseCollecte, lancerWatchPosition, lancerPollingInstruction]);

  // ---------------------------------------------------------------------------
  // PASSER EN LIVRAISON
  // ---------------------------------------------------------------------------
  const passerEnLivraison = useCallback(async () => {
    try {
      setState(s => ({ ...s, chargement: true, erreur: null }));

      const loc = await obtenirPositionGPS();
      const position = { lat: loc.coords.latitude, lng: loc.coords.longitude };

      const res = await apiDemarrerLivraison(livraisonId, position);
      const nav = res.navigationLivraison;
      const coords = extraireCoordonnees(nav.route);
      if (!coords || coords.length < 2) throw new Error("Route livraison introuvable");

      const segments = construireSegments([], coords);
      initialiserRoute(coords);

      const instruction = nav.etapes?.[0]?.instruction ?? "Suivez l'itinéraire";

      // ✅ Sauvegarder phase → survit au retour en arrière
      await AsyncStorage.setItem(`${CLE_PHASE}_${livraisonId}`, "livraison");

      setState(s => ({
        ...s,
        phase: "livraison",
        chargement: false,
        routeGeometry: coords,
        segmentsRoute: segments,
        positionActuelle: position,
        adresseDestination: adresseLivraison,
        instructionCourante: instruction,
        directionCourante: infererDirection(instruction),
      }));

      parlerTexte(`Livraison démarrée. ${instruction}`);
      lancerPollingInstruction();
    } catch (e: any) {
      setState(s => ({ ...s, chargement: false, erreur: e.message ?? "Erreur livraison" }));
    }
  }, [livraisonId, adresseLivraison, lancerPollingInstruction]);

  // ---------------------------------------------------------------------------
  // CONFIRMER LIVRAISON
  // ---------------------------------------------------------------------------
  const confirmerLivraison = useCallback(async () => {
    try {
      setState(s => ({ ...s, chargement: true }));
      await apiConfirmerLivraison(livraisonId);
      watchRef.current?.remove();
      if (instructionTimerRef.current) clearInterval(instructionTimerRef.current);
      Speech.stop();
      await AsyncStorage.removeItem(`${CLE_PHASE}_${livraisonId}`);

      setState(s => ({ ...s, phase: "terminee", navigationTerminee: true, progress: 100, chargement: false }));
      parlerTexte("Livraison confirmée avec succès !");
      setTimeout(() => router.push("/historique"), 1500);
      onConfirmer?.();
    } catch (e: any) {
      setState(s => ({ ...s, chargement: false, erreur: e.message ?? "Erreur confirmation" }));
    }
  }, [livraisonId, onConfirmer, router]);

  useEffect(() => {
    return () => {
      watchRef.current?.remove();
      if (instructionTimerRef.current) clearInterval(instructionTimerRef.current);
      Speech.stop();
    };
  }, []);

  return { ...state, demarrerNavigation, passerEnLivraison, confirmerLivraison };
};