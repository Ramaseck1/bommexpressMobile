// MapScreen.tsx — Tracé multi-couleurs trafic + phase persistante

import React, { useEffect, useRef, useState } from "react";
import {
  View, Text, TouchableOpacity, StyleSheet,
  ActivityIndicator, Animated, Easing, StatusBar,
  Platform, Dimensions, Linking, Modal,
} from "react-native";
import { useLocalSearchParams } from "expo-router";
import MapView, { PROVIDER_GOOGLE, Polyline, Marker } from "react-native-maps";

import {
  useDeliveryNavigation,
  formaterDistance, formaterDuree,
  type DirectionFleche, type PhaseNavigation, type SegmentRoute,
} from "@/hooks/useDeliveryNavigation";

// ---------------------------------------------------------------------------
// THÈME PAR PHASE — plus d'orange pour la route (géré par segments trafic)
// ---------------------------------------------------------------------------
const THEME = {
  collecte: {
    primary: "#0077B6",      // bleu pour collecte
    bg: "#EBF2F7",
    card: "#FFFFFF",
    border: "#B8D4E8",
    routeCasing: "#93C5FD",  // casing bleu clair
  },
  livraison: {
    primary: "#7C3AED",      // violet pour livraison
    bg: "#F3F0FF",
    card: "#FFFFFF",
    border: "#C4B5FD",
    routeCasing: "#DDD6FE",
  },
  terminee: {
    primary: "#2D8A4E",
    bg: "#EAF4EC",
    card: "#FFFFFF",
    border: "#B3D9BF",
    routeCasing: "#A3CEB0",
  },
};

const SAFE_TOP = Platform.OS === "ios" ? 54 : 32;
const SAFE_BOT = Platform.OS === "ios" ? 34 : 16;
const SEUIL_PROXIMITE = 200;

const toLatLng = (coords: [number, number][]) =>
  coords.map(([lng, lat]) => ({ latitude: lat, longitude: lng }));

const calculerBoundsLatLng = (coords: [number, number][]) => {
  if (!coords || coords.length < 2) return null;
  const lats = coords.map(c => c[1]), lngs = coords.map(c => c[0]);
  const minLat = Math.min(...lats), maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: (maxLat - minLat) * 1.4 + 0.005,
    longitudeDelta: (maxLng - minLng) * 1.4 + 0.005,
  };
};

// ---------------------------------------------------------------------------
// LÉGENDE TRAFIC
// ---------------------------------------------------------------------------
const LegendeTrafic = () => (
  <View style={lgS.wrap}>
    <View style={lgS.item}><View style={[lgS.dot, { backgroundColor: "#22c55e" }]} /><Text style={lgS.txt}>Libre</Text></View>
    <View style={lgS.item}><View style={[lgS.dot, { backgroundColor: "#eab308" }]} /><Text style={lgS.txt}>Ralenti</Text></View>
    <View style={lgS.item}><View style={[lgS.dot, { backgroundColor: "#ef4444" }]} /><Text style={lgS.txt}>Bloqué</Text></View>
  </View>
);
const lgS = StyleSheet.create({
  wrap:  { flexDirection: "row", gap: 10, alignItems: "center" },
  item:  { flexDirection: "row", alignItems: "center", gap: 4 },
  dot:   { width: 10, height: 10, borderRadius: 5 },
  txt:   { fontSize: 10, color: "#555", fontWeight: "600" },
});

// ---------------------------------------------------------------------------
// FLÈCHE DIRECTIONNELLE
// ---------------------------------------------------------------------------
const FlecheDirectionnelle = ({ direction, couleur, taille = 44 }: {
  direction: DirectionFleche; couleur: string; taille?: number;
}) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const prevDir = useRef(direction);

  useEffect(() => {
    if (prevDir.current !== direction) {
      prevDir.current = direction;
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.25, duration: 180, useNativeDriver: true, easing: Easing.out(Easing.back(4)) }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 300, useNativeDriver: true, easing: Easing.out(Easing.ease) }),
      ]).start();
    } else {
      const loop = Animated.loop(Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.07, duration: 1000, useNativeDriver: true, easing: Easing.inOut(Easing.ease) }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1000, useNativeDriver: true, easing: Easing.inOut(Easing.ease) }),
      ]));
      loop.start();
      return () => loop.stop();
    }
  }, [direction]);

  const getRotation = () => {
    switch (direction) {
      case "gauche": return "-90deg"; case "droite": return "90deg";
      case "gauche_leger": return "-45deg"; case "droite_leger": return "45deg";
      case "demi_tour": return "180deg"; default: return "0deg";
    }
  };
  const isSpecial = direction === "arrivee" || direction === "rond_point";
  const emoji = direction === "arrivee" ? "📍" : direction === "rond_point" ? "↻" : null;

  return (
    <Animated.View style={[flecheS.wrap, {
      width: taille+20, height: taille+20, borderRadius: (taille+20)/2,
      borderColor: couleur+"55", backgroundColor: couleur+"18", transform: [{ scale: pulseAnim }],
    }]}>
      {isSpecial && emoji
        ? <Text style={{ fontSize: taille*0.65 }}>{emoji}</Text>
        : <Text style={[flecheS.arrow, { fontSize: taille*0.85, color: couleur, transform: [{ rotate: getRotation() }] }]}>▲</Text>
      }
    </Animated.View>
  );
};
const flecheS = StyleSheet.create({
  wrap:  { borderWidth: 2, alignItems: "center", justifyContent: "center" },
  arrow: { fontWeight: "900" },
});

// ---------------------------------------------------------------------------
// BADGE PHASE
// ---------------------------------------------------------------------------
const BadgePhase = ({ phase, couleur }: { phase: PhaseNavigation; couleur: string }) => {
  const label = phase === "collecte" ? "Phase 1 — Collecte" : phase === "livraison" ? "Phase 2 — Livraison" : "Terminée";
  const icone = phase === "collecte" ? "📦" : phase === "livraison" ? "🛵" : "✅";
  return (
    <View style={[bdgS.badge, { borderColor: couleur+"60", backgroundColor: couleur+"20" }]}>
      <Text style={bdgS.ic}>{icone}</Text>
      <Text style={[bdgS.lbl, { color: couleur }]}>{label}</Text>
    </View>
  );
};
const bdgS = StyleSheet.create({
  badge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 11, paddingVertical: 5, borderRadius: 20, borderWidth: 1 },
  ic: { fontSize: 12 }, lbl: { fontSize: 11, fontWeight: "700", letterSpacing: 0.3 },
});

// ---------------------------------------------------------------------------
// BARRE PROGRESSION
// ---------------------------------------------------------------------------
const BarreProgression = ({ progress, couleur }: { progress: number; couleur: string }) => {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: progress, duration: 700, useNativeDriver: false, easing: Easing.out(Easing.cubic) }).start();
  }, [progress]);
  return (
    <View style={pgS.track}>
      <Animated.View style={[pgS.fill, { backgroundColor: couleur, width: anim.interpolate({ inputRange: [0,100], outputRange: ["0%","100%"] }) }]} />
    </View>
  );
};
const pgS = StyleSheet.create({
  track: { height: 3, backgroundColor: "#FFFFFF10", borderRadius: 2, overflow: "hidden", marginBottom: 14 },
  fill:  { height: "100%", borderRadius: 2 },
});

// ---------------------------------------------------------------------------
// BADGE RECALCUL
// ---------------------------------------------------------------------------
const BadgeRecalcul = ({ couleur }: { couleur: string }) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.timing(fadeAnim, { toValue: 0.3, duration: 600, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, []);
  return (
    <Animated.View style={[rcS.badge, { borderColor: couleur+"80", backgroundColor: couleur+"20", opacity: fadeAnim }]}>
      <Text style={rcS.ic}>🔄</Text>
      <Text style={[rcS.txt, { color: couleur }]}>Recalcul…</Text>
    </Animated.View>
  );
};
const rcS = StyleSheet.create({
  badge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14, borderWidth: 1 },
  ic: { fontSize: 11 }, txt: { fontSize: 11, fontWeight: "700" },
});

// ---------------------------------------------------------------------------
// ÉCRAN PRINCIPAL
// ---------------------------------------------------------------------------
export default function MapScreen({ onConfirmer }: { onConfirmer?: () => void }) {
  const params = useLocalSearchParams<any>();

  const getNum = (v: any): number | null => { const n = Number(Array.isArray(v) ? v[0] : v); return isNaN(n) || n <= 0 ? null : n; };
  const getStr = (v: any): string => typeof v === "string" ? v : Array.isArray(v) ? v[0] : "";

  const livraisonId           = getNum(params.livraisonId);
  const livreurId             = getNum(params.livreurId);
  const adresseCollecte       = getStr(params.adresseCollecte);
  const adresseLivraison      = getStr(params.adresseLivraison);
  const nomClient             = getStr(params.nomClient);
  const telephoneClient       = getStr(params.telephoneClient);
  const telephoneDestinataire = getStr(params.telephoneDestinataire);

  const [modeCamera, setModeCamera] = useState<"suivi" | "overview">("suivi");
  const [modalDetailVisible, setModalDetailVisible] = useState(false);

  const mapRef       = useRef<MapView>(null);
  const routeHashRef = useRef<string>("");

  const nav = useDeliveryNavigation({
    livraisonId: livraisonId ?? 0,
    livreurId:   livreurId   ?? 0,
    adresseCollecte,
    adresseLivraison,
    onConfirmer,
  });

  const theme = THEME[nav.phase] ?? THEME.collecte;

  useEffect(() => {
    if (!livraisonId || !livreurId) return;
    nav.demarrerNavigation();
  }, []);

  useEffect(() => {
    if (!livraisonId || !livreurId) return;
    if (!nav.routeGeometry || nav.routeGeometry.length < 2) return;
    const destination = nav.routeGeometry.at(-1);
    const hash = `${nav.phase}-${destination?.[0].toFixed(4)},${destination?.[1].toFixed(4)}`;
    if (hash === routeHashRef.current) return;
    routeHashRef.current = hash;

    let coordsPourBounds = [...nav.routeGeometry];
    if (nav.positionActuelle) coordsPourBounds = [[nav.positionActuelle.lng, nav.positionActuelle.lat] as [number,number], ...coordsPourBounds];
    if (!calculerBoundsLatLng(coordsPourBounds)) return;
    setModeCamera("overview");
    mapRef.current?.fitToCoordinates(toLatLng(coordsPourBounds), {
      edgePadding: { top: SAFE_TOP + 160, bottom: 280, left: 40, right: 40 },
      animated: true,
    });
    const timer = setTimeout(() => setModeCamera("suivi"), 4000);
    return () => clearTimeout(timer);
  }, [nav.phase, nav.routeGeometry?.at(-1)?.[0], nav.routeGeometry?.at(-1)?.[1]]);

  useEffect(() => {
    if (!livraisonId || !livreurId || modeCamera !== "suivi" || !nav.positionActuelle || !mapRef.current) return;
    mapRef.current.animateCamera(
      { center: { latitude: nav.positionActuelle.lat, longitude: nav.positionActuelle.lng }, zoom: 17, heading: nav.heading, pitch: 45 },
      { duration: 800 }
    );
  }, [nav.positionActuelle, modeCamera]);

  if (!livraisonId || !livreurId) {
    return (
      <View style={s.center}>
        <Text style={s.errEmoji}>⚠️</Text>
        <Text style={s.errTxt}>Paramètres invalides{"\n"}livraisonId : {String(params.livraisonId)}{"\n"}livreurId : {String(params.livreurId)}</Text>
      </View>
    );
  }

  if (nav.erreur) {
    return (
      <View style={[s.center, { backgroundColor: theme.bg }]}>
        <Text style={s.errEmoji}>⚠️</Text>
        <Text style={s.errTxt}>{nav.erreur}</Text>
        <TouchableOpacity style={[s.btnRetry, { backgroundColor: theme.primary }]} onPress={nav.demarrerNavigation}>
          <Text style={s.btnRetryTxt}>Réessayer</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const appelerTel = (tel: string) => { if (tel) Linking.openURL(`tel:${tel}`); };
  const etaStr = nav.eta ? nav.eta.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "--:--";
  const destinationCoords = nav.routeGeometry?.at(-1) ?? null;

  return (
    <View style={s.root}>
      <StatusBar barStyle="dark-content" translucent backgroundColor="transparent" />

      {/* ════════ CARTE ════════ */}
      <MapView
        ref={mapRef}
        style={s.map}
        provider={PROVIDER_GOOGLE}
        showsTraffic={false}          // désactivé — on gère le trafic nous-mêmes
        showsUserLocation={true}
        showsMyLocationButton={false}
        showsBuildings={true}
        showsPointsOfInterests={true}
        showsCompass={false}
        zoomControlEnabled={false}
        rotateEnabled={true}
        pitchEnabled={true}
        onPanDrag={() => setModeCamera("overview")}
        initialRegion={{ latitude: 14.6937, longitude: -17.4441, latitudeDelta: 0.05, longitudeDelta: 0.05 }}
      >
        {/* ── TRACÉ TRAFIC : casing blanc derrière chaque segment ── */}
        {nav.segmentsRoute.map((seg: SegmentRoute, i: number) => (
          <Polyline
            key={`casing_${i}`}
            coordinates={seg.coords}
            strokeColor="#FFFFFF"
            strokeWidth={11}
            lineCap="round"
            lineJoin="round"
          />
        ))}

        {/* ── TRACÉ TRAFIC : segment coloré vert/jaune/rouge ── */}
        {nav.segmentsRoute.map((seg: SegmentRoute, i: number) => (
          <Polyline
            key={`seg_${i}`}
            coordinates={seg.coords}
            strokeColor={seg.couleur}
            strokeWidth={6}
            lineCap="round"
            lineJoin="round"
          />
        ))}

        {/* Fallback : si pas de segments, tracé simple */}
        {nav.segmentsRoute.length === 0 && nav.routeGeometry && nav.routeGeometry.length >= 2 && (
          <>
            <Polyline coordinates={toLatLng(nav.routeGeometry)} strokeColor="#FFFFFF" strokeWidth={11} lineCap="round" lineJoin="round" />
            <Polyline coordinates={toLatLng(nav.routeGeometry)} strokeColor="#22c55e" strokeWidth={6} lineCap="round" lineJoin="round" />
          </>
        )}

        {/* MARQUEUR DESTINATION */}
        {destinationCoords && (
          <Marker coordinate={{ latitude: destinationCoords[1], longitude: destinationCoords[0] }} anchor={{ x: 0.5, y: 1 }} tracksViewChanges={false}>
            <View style={mk.destWrap}>
              <View style={[mk.destDot, { backgroundColor: theme.primary }]}>
                <Text style={mk.destEmoji}>📍</Text>
              </View>
              <View style={[mk.destStem, { backgroundColor: theme.primary }]} />
            </View>
          </Marker>
        )}

        {/* MARQUEUR LIVREUR */}
        {nav.positionActuelle && (
          <Marker
            coordinate={{ latitude: nav.positionActuelle.lat, longitude: nav.positionActuelle.lng }}
            anchor={{ x: 0.5, y: 0.5 }} rotation={nav.heading} flat tracksViewChanges={false}
          >
            <View style={mk.motoWrap}>
              <View style={mk.motoHalo} />
              <Text style={mk.motoEmoji}>🛵</Text>
            </View>
          </Marker>
        )}
      </MapView>

      {/* ════════ BOUTONS FLOTTANTS ════════ */}
      <View style={s.floatingBtns}>
        <TouchableOpacity
          style={[s.floatBtn, { borderColor: theme.primary+"80", backgroundColor: "#fff" }]}
          onPress={() => {
            setModeCamera("suivi");
            if (nav.positionActuelle && mapRef.current)
              mapRef.current.animateCamera({ center: { latitude: nav.positionActuelle.lat, longitude: nav.positionActuelle.lng }, zoom: 17, heading: nav.heading, pitch: 45 }, { duration: 800 });
          }}
        >
          <Text style={[s.floatBtnTxt, { color: theme.primary }]}>{modeCamera === "suivi" ? "🎯" : "📍"}</Text>
        </TouchableOpacity>

        {nav.routeGeometry && nav.routeGeometry.length >= 2 && (
          <TouchableOpacity
            style={[s.floatBtn, { borderColor: theme.primary+"60", backgroundColor: "#fff" }]}
            onPress={() => {
              setModeCamera("overview");
              let coords = [...nav.routeGeometry!];
              if (nav.positionActuelle) coords = [[nav.positionActuelle.lng, nav.positionActuelle.lat] as [number,number], ...coords];
              mapRef.current?.fitToCoordinates(toLatLng(coords), { edgePadding: { top: 160, bottom: 280, left: 40, right: 40 }, animated: true });
            }}
          >
            <Text style={[s.floatBtnTxt, { color: theme.primary }]}>🗺️</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* ════════ HUD HAUT ════════ */}
      <View style={[s.topCard, { top: SAFE_TOP, backgroundColor: "#FFFFFFF2", borderColor: theme.border }]}>
        <View style={s.topRow}>
          <BadgePhase phase={nav.phase} couleur={theme.primary} />
          <View style={s.topRowRight}>
            {nav.recalculEnCours && <BadgeRecalcul couleur={theme.primary} />}
            {nav.vitesse > 0 && (
              <View style={[s.vitessePill, { backgroundColor: theme.primary+"20" }]}>
                <Text style={[s.vitesseTxt, { color: theme.primary }]}>{nav.vitesse} km/h</Text>
              </View>
            )}
          </View>
        </View>

        <View style={[s.sep, { backgroundColor: theme.border }]} />

        <View style={s.instrRow}>
          <FlecheDirectionnelle direction={nav.directionCourante} couleur={theme.primary} taille={40} />
          <View style={s.instrTexts}>
            {nav.chargement
              ? <ActivityIndicator color={theme.primary} size="small" />
              : <>
                  <Text style={s.instrTxt} numberOfLines={2}>{nav.instructionCourante || "Calcul de l'itinéraire…"}</Text>
                  {nav.distanceProchainVirage > 0 && (
                    <Text style={[s.distVirage, { color: theme.primary }]}>dans {formaterDistance(nav.distanceProchainVirage)}</Text>
                  )}
                </>
            }
          </View>
        </View>

        {nav.adresseDestination ? <Text style={s.adresseDest} numberOfLines={1}>📍 {nav.adresseDestination}</Text> : null}

        {/* Légende trafic */}
        <LegendeTrafic />

        {nav.congestionsDetectees && (
          <View style={s.alerteTrafic}>
            <Text style={s.alerteTraficTxt}>🚦 Trafic chargé sur votre itinéraire</Text>
          </View>
        )}
      </View>

      {/* ════════ HUD BAS ════════ */}
      <View style={[s.bottomCard, { paddingBottom: SAFE_BOT+8, backgroundColor: "#FFFFFFF5", borderTopColor: theme.border }]}>
        <BarreProgression progress={nav.progress} couleur={theme.primary} />

        <View style={s.etaRow}>
          <View style={s.etaItem}><Text style={s.etaLabel}>ARRIVÉE</Text><Text style={[s.etaVal, { color: theme.primary }]}>{etaStr}</Text></View>
          <View style={[s.etaDivider, { backgroundColor: theme.border }]} />
          <View style={s.etaItem}><Text style={s.etaLabel}>DURÉE</Text><Text style={s.etaVal}>{formaterDuree(nav.dureeRestante)}</Text></View>
          <View style={[s.etaDivider, { backgroundColor: theme.border }]} />
          <View style={s.etaItem}><Text style={s.etaLabel}>DISTANCE</Text><Text style={s.etaVal}>{formaterDistance(nav.distanceRestante)}</Text></View>
        </View>

        {/* PHASE 1 — COLLECTE */}
        {nav.phase === "collecte" && (
          <>
            <View style={[s.clientCard, { borderColor: theme.border }]}>
              <View style={s.clientCardLeft}>
                <View style={[s.clientCardAvatar, { backgroundColor: theme.primary+"25" }]}>
                  <Text style={[s.clientCardAvatarTxt, { color: theme.primary }]}>{nomClient?.[0]?.toUpperCase() ?? "?"}</Text>
                </View>
                <View style={s.clientCardInfo}>
                  <Text style={s.clientCardName} numberOfLines={1}>{nomClient || "Client"}</Text>
                  <Text style={s.clientCardPhone}>{telephoneClient || "—"}</Text>
                </View>
              </View>
              <TouchableOpacity style={[s.btnCallCard, { backgroundColor: "#22c55e" }]} onPress={() => appelerTel(telephoneClient)}>
                <Text style={s.btnCallCardIcon}>📞</Text>
              </TouchableOpacity>
            </View>

            {nav.distanceRestante > SEUIL_PROXIMITE ? (
              <View style={[s.btnAction, s.btnActionLocked, { marginBottom: 24 }]}>
                <Text style={s.btnActionLockedTxt}>🔒 Arrivé — Démarrer la livraison</Text>
                <Text style={s.btnActionLockedSub}>Encore {Math.round(nav.distanceRestante)} m jusqu'au point de collecte</Text>
              </View>
            ) : (
              <TouchableOpacity
                style={[s.btnAction, { backgroundColor: theme.primary, marginBottom: 24 }]}
                onPress={nav.passerEnLivraison}
                disabled={nav.chargement}
              >
                {nav.chargement
                  ? <ActivityIndicator color="#fff" />
                  : <><Text style={s.btnActionTxt}>Arrivé — Démarrer la livraison</Text><Text style={s.btnActionSub}>Vous êtes au point de collecte ?</Text></>
                }
              </TouchableOpacity>
            )}
          </>
        )}

        {/* PHASE 2 — LIVRAISON */}
        {nav.phase === "livraison" && (
          <>
            <View style={[s.clientCard, { borderColor: theme.border }]}>
              <View style={s.clientCardLeft}>
                <View style={[s.clientCardAvatar, { backgroundColor: theme.primary+"25" }]}>
                  <Text style={[s.clientCardAvatarTxt, { color: theme.primary }]}>📦</Text>
                </View>
                <View style={s.clientCardInfo}>
                  <Text style={s.clientCardName}>Destinataire</Text>
                  <Text style={s.clientCardPhone}>{telephoneDestinataire || "—"}</Text>
                </View>
              </View>
              <View style={s.clientCardActions}>
                <TouchableOpacity style={[s.btnCallCard, { backgroundColor: "#22c55e" }]} onPress={() => appelerTel(telephoneDestinataire)}>
                  <Text style={s.btnCallCardIcon}>📞</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.btnCallCard, { backgroundColor: theme.primary+"20", borderWidth: 1, borderColor: theme.primary }]}
                  onPress={() => setModalDetailVisible(true)}
                >
                  <Text style={s.btnCallCardIcon}>🪪</Text>
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              style={[s.btnAction, { backgroundColor: theme.primary, marginBottom: 24 }]}
              onPress={nav.confirmerLivraison}
              disabled={nav.chargement}
            >
              {nav.chargement
                ? <ActivityIndicator color="#fff" />
                : <><Text style={s.btnActionTxt}>Confirmer la livraison</Text><Text style={s.btnActionSub}>Colis remis au destinataire</Text></>
              }
            </TouchableOpacity>
          </>
        )}

        {/* TERMINÉE */}
        {nav.phase === "terminee" && (
          <View style={[s.btnAction, { backgroundColor: "#00E676", marginBottom: 24 }]}>
            <Text style={s.btnActionTxt}>✅ Livraison confirmée !</Text>
          </View>
        )}
      </View>

      {/* MODAL DÉTAIL */}
      <Modal visible={modalDetailVisible} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <View style={[s.modalSheet, { borderColor: theme.border }]}>
            <View style={s.modalHandle} />
            <Text style={[s.modalTitle, { color: theme.primary }]}>Détails du client</Text>
            <View style={s.modalSection}><Text style={s.modalLabel}>CLIENT</Text><Text style={s.modalVal}>{nomClient || "—"}</Text></View>
            <View style={s.modalRow}>
              <View style={s.modalField}><Text style={s.modalLabel}>TÉLÉPHONE</Text><TouchableOpacity onPress={() => appelerTel(telephoneClient)}><Text style={[s.modalVal, { color: "#22c55e" }]}>{telephoneClient || "—"}</Text></TouchableOpacity></View>
              <View style={s.modalField}><Text style={s.modalLabel}>TEL DESTINATAIRE</Text><TouchableOpacity onPress={() => appelerTel(telephoneDestinataire)}><Text style={[s.modalVal, { color: "#22c55e" }]}>{telephoneDestinataire || "—"}</Text></TouchableOpacity></View>
            </View>
            <View style={s.modalSection}><Text style={s.modalLabel}>ADRESSE D'ENLÈVEMENT</Text><Text style={s.modalVal}>{adresseCollecte || "—"}</Text></View>
            <View style={s.modalSection}><Text style={s.modalLabel}>ADRESSE DE LIVRAISON</Text><Text style={s.modalVal}>{adresseLivraison || "—"}</Text></View>
            <View style={s.modalCallRow}>
              {telephoneClient && <TouchableOpacity style={[s.modalCallBtn, { backgroundColor: "#22c55e" }]} onPress={() => appelerTel(telephoneClient)}><Text style={s.modalCallBtnTxt}>📞 Appeler client</Text></TouchableOpacity>}
              {telephoneDestinataire && <TouchableOpacity style={[s.modalCallBtn, { backgroundColor: theme.primary }]} onPress={() => appelerTel(telephoneDestinataire)}><Text style={s.modalCallBtnTxt}>📞 Appeler destinataire</Text></TouchableOpacity>}
            </View>
            <TouchableOpacity style={[s.modalCloseBtn, { backgroundColor: "#f1f5f9", borderColor: "#e2e8f0" }]} onPress={() => setModalDetailVisible(false)}>
              <Text style={s.modalCloseBtnTxt}>Fermer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ---------------------------------------------------------------------------
// STYLES MARQUEURS
// ---------------------------------------------------------------------------
const mk = StyleSheet.create({
  destWrap: { alignItems: "center" },
  destDot:  { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", borderWidth: 2.5, borderColor: "#FFFFFF", shadowColor: "#000", shadowOpacity: 0.3, shadowRadius: 4, elevation: 6 },
  destEmoji: { fontSize: 16 },
  destStem: { width: 3, height: 8, borderRadius: 2 },
  motoWrap: { alignItems: "center", justifyContent: "center" },
  motoHalo: { position: "absolute", width: 56, height: 56, borderRadius: 28, backgroundColor: "rgba(0,119,182,0.2)", borderWidth: 1.5, borderColor: "rgba(0,119,182,0.4)" },
  motoEmoji: { fontSize: 28 },
});

// ---------------------------------------------------------------------------
// STYLES PRINCIPAUX
// ---------------------------------------------------------------------------
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#EBF2F7" },
  map:  { flex: 1 },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#000", gap: 14, padding: 24 },
  errEmoji: { fontSize: 40 }, errTxt: { color: "#FF5555", fontSize: 13, textAlign: "center", lineHeight: 20 },
  btnRetry: { paddingHorizontal: 28, paddingVertical: 12, borderRadius: 12, marginTop: 4 }, btnRetryTxt: { color: "#fff", fontWeight: "800", fontSize: 14 },
  floatingBtns: { position: "absolute", right: 14, top: "45%", gap: 10 },
  floatBtn: { width: 46, height: 46, borderRadius: 23, borderWidth: 1, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOpacity: 0.5, shadowRadius: 8, elevation: 6 },
  floatBtnTxt: { fontSize: 20 },
  topCard: { position: "absolute", left: 12, right: 12, borderRadius: 20, borderWidth: 1, padding: 14, gap: 10, shadowColor: "#000", shadowOpacity: 0.7, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 10 },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  topRowRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  vitessePill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 }, vitesseTxt: { fontSize: 12, fontWeight: "700" },
  sep: { height: 1 },
  instrRow: { flexDirection: "row", alignItems: "center", gap: 12 }, instrTexts: { flex: 1, gap: 3 },
  instrTxt: { color: "#111111", fontWeight: "800", fontSize: 16, lineHeight: 22 }, distVirage: { fontSize: 13, fontWeight: "600" },
  adresseDest: { color: "#444444", fontSize: 11, lineHeight: 16 },
  alerteTrafic: { backgroundColor: "#FF930018", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, borderLeftWidth: 3, borderLeftColor: "#FF9300" },
  alerteTraficTxt: { color: "#FF9300", fontSize: 11, fontWeight: "600" },
  bottomCard: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 14, borderTopWidth: 1, shadowColor: "#000", shadowOpacity: 0.8, shadowRadius: 20, elevation: 12 },
  etaRow: { flexDirection: "row", justifyContent: "space-around", alignItems: "center", marginBottom: 14 },
  etaItem: { alignItems: "center", gap: 4 }, etaLabel: { color: "#666666", fontSize: 9, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase" }, etaVal: { color: "#111111", fontSize: 16, fontWeight: "800" },
  etaDivider: { width: 1, height: 30 },
  btnAction: { borderRadius: 14, paddingVertical: 16, alignItems: "center", gap: 3 }, btnActionTxt: { color: "#FFFFFF", fontWeight: "800", fontSize: 15 }, btnActionSub: { color: "#FFFFFF99", fontSize: 11, fontWeight: "500" },
  btnActionLocked: { backgroundColor: "#e2e8f0" }, btnActionLockedTxt: { color: "#94a3b8", fontWeight: "800", fontSize: 14 }, btnActionLockedSub: { color: "#94a3b8", fontSize: 11, fontWeight: "500", textAlign: "center", paddingHorizontal: 8 },
  clientCard: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#00000008", borderRadius: 12, borderWidth: 1, padding: 10, marginBottom: 10 },
  clientCardLeft: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  clientCardAvatar: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" }, clientCardAvatarTxt: { fontWeight: "800", fontSize: 15 },
  clientCardInfo: { flex: 1 }, clientCardName: { color: "#111111", fontWeight: "700", fontSize: 13, marginBottom: 2 }, clientCardPhone: { color: "#555555", fontSize: 12 },
  clientCardActions: { flexDirection: "row", gap: 8 }, btnCallCard: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" }, btnCallCardIcon: { fontSize: 16 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.65)", justifyContent: "flex-end" },
  modalSheet: { backgroundColor: "#ffffff", borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 36, borderWidth: 1, borderBottomWidth: 0 },
  modalHandle: { width: 40, height: 4, backgroundColor: "#e5e7eb", borderRadius: 2, alignSelf: "center", marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: "800", letterSpacing: -0.4, marginBottom: 20 },
  modalSection: { marginBottom: 16 }, modalRow: { flexDirection: "row", gap: 16, marginBottom: 16 }, modalField: { flex: 1 },
  modalLabel: { color: "#94a3b8", fontSize: 10, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase", marginBottom: 4 }, modalVal: { color: "#0f172a", fontSize: 14, fontWeight: "500", lineHeight: 20 },
  modalCallRow: { flexDirection: "row", gap: 10, marginBottom: 12 }, modalCallBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: "center", justifyContent: "center" }, modalCallBtnTxt: { color: "#fff", fontWeight: "700", fontSize: 13 },
  modalCloseBtn: { padding: 14, borderRadius: 14, alignItems: "center", borderWidth: 1 }, modalCloseBtnTxt: { color: "#475569", fontWeight: "700", fontSize: 14 },
});