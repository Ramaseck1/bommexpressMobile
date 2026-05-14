// HomeScreen.tsx
import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Switch,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Modal,
  Linking,
  StatusBar,
  Platform,
  Animated,
  Image,
  useColorScheme
} from "react-native";
import { useRouter } from "expo-router";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import { Colors } from "@/constants/theme";
import { authAPI } from "@/services/api";
import {
  getMissions,
  Mission,
  accepterMission,
  toggleDisponibilite,
  getProfil,
  getRevenus,
  annulerMission,
  getRevenusJour,
  RevenusJourResponse,
} from "@/services/apiLivreur";
import { useSafeAreaInsets } from 'react-native-safe-area-context';


import { RefreshControl } from 'react-native';
import { storage } from '@/services/api';
import { Alert } from "react-native";
import Toast from "react-native-toast-message";

// ─── Config notifications ────────────────────────────────────────────────────
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

async function demanderPermissions() {
  if (!Device.isDevice) return false;

  const existingPermission: any =
    await Notifications.getPermissionsAsync();

  let finalStatus = existingPermission.status;

  if (finalStatus !== "granted") {
    const requestPermission: any =
      await Notifications.requestPermissionsAsync();

    finalStatus = requestPermission.status;
  }

  if (finalStatus !== "granted") {
    console.warn("❌ Permission notifications refusée");
    return false;
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(
      "nouvelles-missions-v2",
      {
        name: "Nouvelles missions",
        importance: Notifications.AndroidImportance.MAX,
        sound: "alarm",
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#f97316",
      }
    );
  }

  return true;
}

async function envoyerNotification(nombre: number) {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: "🚀 Nouvelle mission disponible !",
      body: `Vous avez ${nombre} nouvelle${nombre > 1 ? "s" : ""} mission${nombre > 1 ? "s" : ""
        } en attente.`,
      sound: "alarm.mp3",      // ✅ avec extension ici
      badge: nombre,
      data: { screen: "home" },
    },
    trigger: {
      channelId: "nouvelles-missions-v2", // ✅ pointer le bon canal
    },
  });
}



// ─── Hook polling ─────────────────────────────────────────────────────────────
function useNouvellesMissions(
  onMissionsUpdated: (missions: Mission[]) => void,
  intervalMs = 15000
) {
  const idsConnus = useRef<Set<number>>(new Set());
  const initialisé = useRef(false);

  useEffect(() => {
    demanderPermissions();

    const check = async () => {
      try {
        const missions = await getMissions();
        const enAttente = missions.filter((m) => m.statut === "en_attente");

        if (!initialisé.current) {
          enAttente.forEach((m) => idsConnus.current.add(m.id));
          initialisé.current = true;
          onMissionsUpdated(missions);
          return;
        }

        const nouvelles = enAttente.filter(
          (m) => !idsConnus.current.has(m.id)
        );

        if (nouvelles.length > 0) {
          nouvelles.forEach((m) => idsConnus.current.add(m.id));
          await envoyerNotification(nouvelles.length);
        }

        // Nettoyer les IDs disparus
        const idsActuels = new Set(enAttente.map((m) => m.id));
        idsConnus.current.forEach((id) => {
          if (!idsActuels.has(id)) idsConnus.current.delete(id);
        });

        onMissionsUpdated(missions);
      } catch (err) {
        console.log("Erreur polling missions:", err);
      }
    };

    check();
    const interval = setInterval(check, intervalMs);
    return () => clearInterval(interval);
  }, []);
}
export const showToast = (type: "success" | "error", text: string) => {
  Toast.show({
    type,
    text1: type === "success" ? "Succès" : "Erreur",
    text2: text,
    position: "top",
    visibilityTime: 3000,
  });
};

function PulsingBadge() {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.2, duration: 600, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 600, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  return (
    <Animated.View style={[styles.pulsingBadge, { opacity }]}>
      <Text style={styles.pulsingBadgeText}>⚠️ Activer</Text>
    </Animated.View>
  );
}

// ─── Modal contact admin ──────────────────────────────────────────────────────
function ProfilNonValideModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <View style={styles.adminModalBox}>
          <View style={styles.adminModalIcon}>
            <Text style={{ fontSize: 32 }}>🔐</Text>
          </View>

          <Text style={styles.adminModalTitle}>Compte en attente</Text>
          <Text style={styles.adminModalSubtitle}>
            Votre profil doit être validé par l'administrateur avant de pouvoir activer votre disponibilité.
          </Text>

          <View style={styles.adminContactCard}>
            <Text style={styles.adminContactLabel}>CONTACTER L'ADMIN</Text>

            <TouchableOpacity
              style={styles.adminContactRow}
              onPress={() => Linking.openURL("mailto:seckrama099@gmail.com")}
              activeOpacity={0.75}
            >
              <Text style={styles.adminContactIcon}>✉️</Text>
              <View>
                <Text style={styles.adminContactType}>Email</Text>
                <Text style={styles.adminContactValue}>seckrama099@gmail.com</Text>
              </View>
            </TouchableOpacity>

            <View style={styles.adminDivider} />

            <TouchableOpacity
              style={styles.adminContactRow}
              onPress={() => Linking.openURL("https://wa.me/221784704292")}
              activeOpacity={0.75}
            >
              <Text style={styles.adminContactIcon}>💬</Text>
              <View>
                <Text style={styles.adminContactType}>WhatsApp</Text>
                <Text style={styles.adminContactValue}>+221 78 470 42 92</Text>
              </View>
            </TouchableOpacity>

            <View style={styles.adminDivider} />

            <TouchableOpacity
              style={styles.adminContactRow}
              onPress={() => Linking.openURL("tel:+221784704292")}
              activeOpacity={0.75}
            >
              <Text style={styles.adminContactIcon}>📞</Text>
              <View>
                <Text style={styles.adminContactType}>Téléphone</Text>
                <Text style={styles.adminContactValue}>+221 78 470 42 92</Text>
              </View>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.adminCloseBtn} onPress={onClose} activeOpacity={0.85}>
            <Text style={styles.adminCloseBtnText}>Fermer</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ─── Composant principal ──────────────────────────────────────────────────────
export default function HomeScreen() {
  const [missions, setMissions] = useState<Mission[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const insets = useSafeAreaInsets();

  const [profilValide, setProfilValide] = useState<boolean | null>(null);
  const [showModalAdmin, setShowModalAdmin] = useState(false);

  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";

  const [loading, setLoading] = useState(true);
  const [selectedMission, setSelectedMission] = useState<Mission | null>(null);
  const [toggling, setToggling] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [revenus, setRevenus] = useState<any>(null);
  const [available, setAvailable] = useState(true);
  const [revenusJour, setRevenusJour] = useState<RevenusJourResponse | null>(
    null
  );


  const router = useRouter();




  const today = new Date().toISOString().split("T")[0];
  const missionsEnAttente = missions.filter(
    (m) => m.statut === "en_attente"
  ).length;
  const missionsEnCours = missions.filter(
    (m) => m.statut === "en_cours"
  ).length;
  const missionsToday = missions.filter(
    (m) => m.statut === "livree" && m.dateLivraison?.startsWith(today)
  ).length;
  const missionsActives = missions.filter((m) => m.statut !== "livree");

  const chargerDepuisCache = async () => {
    const [missionsCache, revenusCache, revenusJourCache] = await Promise.all([
      storage.getMissions(),
      storage.getFinances(),
      storage.getFinancesJour(),
    ]);
    if (missionsCache.length > 0) setMissions(missionsCache);
    if (revenusCache) setRevenus(revenusCache);
    if (revenusJourCache) setRevenusJour(revenusJourCache);
    setLoading(false);
  };

  // ── Polling avec notifications ────────────────────────────────────────────
  useNouvellesMissions(async (updatedMissions) => {
    setMissions(updatedMissions);
    setLoading(false);
    await storage.setMissions(updatedMissions); // ✅ Sync cache
  }, 15000);

  useEffect(() => {
    chargerDepuisCache(); // ✅ Afficher le cache immédiatement
    Promise.all([loadProfil(), loadUser(), loadRevenus(), loadRevenusJour()]);
  }, []);

  const loadProfil = async () => {
    try {
      const profil = await getProfil();
      setAvailable(profil.livreur?.disponible ?? false);
      setProfilValide(profil.livreur?.profilValide ?? false); // ✅
    } catch (err) {
      console.log("Erreur profil:", err);
    }
  };


  const loadUser = async () => {
    try {
      const u = await authAPI.getUser();
      setUser(u);
    } catch (err) {
      console.log("Erreur user:", err);
    }
  };

  const loadRevenus = async () => {
    try {
      const data = await getRevenus();
      setRevenus(data);
      await storage.setFinances(data); // ✅ Cache mis à jour
    } catch (err) { console.log('Erreur revenus:', err); }
  };

  const loadRevenusJour = async () => {
    try {
      const data = await getRevenusJour();
      setRevenusJour(data);
      await storage.setFinancesJour(data); // ✅ Cache mis à jour
    } catch (err) { console.log('Erreur revenus jour:', err); }
  };

  const callClient = (phone?: string) => {
    if (!phone) return;
    Linking.openURL(`tel:${phone}`);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([loadProfil(), loadUser(), loadRevenus(), loadRevenusJour()]);
    } finally {
      setRefreshing(false);
    }
  };

  // ✅ CORRIGÉ — envoie la position GPS + tous les params nécessaires
  const handleAcceptMission = async (mission: Mission) => {
    try {
      const res = await accepterMission(mission.commande.id);
      setMissions((prev) => prev.filter((m) => m.id !== mission.id));

      console.log("✅ Mission acceptée:", res);

      router.push({
        pathname: "/maps",
        params: {
          livraisonId: String(res.livraison.id),
          livreurId: String(res.livraison.livreurId),
          adresseCollecte: mission.commande.client.adresse,
          adresseLivraison: mission.commande.client.adresseLivraison,
          nomClient: `${mission.commande.client.nom} ${mission.commande.client.prenom}`,
          telephoneClient: mission.commande.client.telephone ?? "",
          telephoneDestinataire: mission.commande.client.telephoneDestinataire ?? "",
        },
      });
    } catch (err) {
      console.log("Erreur accept mission:", err);
      alert("Erreur lors de l'acceptation");
    }
  };
  const handleCancelMission = (mission: Mission) => {
    Alert.alert(
      "Confirmation",
      "Annuler cette mission ?",
      [
        { text: "Non", style: "cancel" },
        {
          text: "Oui",
          onPress: async () => {
            try {
              await annulerMission(mission.id);

              showToast("success", "Mission annulée ✅");

            } catch (err: any) {
              console.log("Erreur annulation :", err.message);

              showToast("error", err.message || "Erreur annulation ❌");
            }
          },
        },
      ]
    );
  };

  return (
    <>
      <StatusBar barStyle="light-content" />
      <View style={[styles.headerAccent, { marginTop: insets.top }]} />


      <View
        style={[
          styles.fixedHeader,
          {
            paddingTop: insets.top + 10,
          },
        ]}
      >
        <View style={styles.headerTop}>
          <View style={styles.headerLeft}>
            <Image
              source={require("@/assets/images/tabIcons/splash.png")}
              style={styles.expressImage}


            />


          </View>


          <View style={styles.avatar1}>
            <View>
              <Text style={styles.names}>
                {user
                  ? `${user.prenom} ${user.nom}`
                  : "Livreur"}
              </Text>

            </View>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {user
                  ? `${user.prenom?.[0] ?? ""}${user.nom?.[0] ?? ""}`
                  : "LV"}
              </Text>


            </View>


          </View>

        </View>


        <View style={styles.statusCard}>
          <View style={styles.statusLeft}>
            <View style={[styles.statusDot, available ? styles.dotGreen : styles.dotRed]} />
            <View>
              <Text style={styles.statusLabel}>Statut de livraison</Text>
              <Text style={[styles.statusValue, available ? styles.textGreen : styles.textRed]}>
                {available ? "Disponible" : "Indisponible"}
              </Text>
            </View>
          </View>

          {profilValide === false ? (
            // ✅ Profil non validé — badge clignotant + tap → popup
            <TouchableOpacity
              onPress={() => setShowModalAdmin(true)}
              activeOpacity={0.8}
            >
              <PulsingBadge />
            </TouchableOpacity>
          ) : (
            <Switch
              value={available}
              disabled={toggling}
              onValueChange={async () => {
                try {
                  setToggling(true);
                  setAvailable((prev) => !prev);
                  const res = await toggleDisponibilite();
                  setAvailable(res.disponible);
                } catch (err) {
                  console.log("Erreur toggle:", err);
                  setAvailable((prev) => !prev);
                } finally {
                  setToggling(false);
                }
              }}
            />
          )}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.inner,
          {
            paddingTop: insets.top + 110,
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.primary}
            colors={[Colors.primary]}
          />
        }
      >

        {/* ── DISPONIBILITÉ ──────────────────────── */}


        {/* ── DISPONIBILITÉ ──────────────────────── */}
        <ProfilNonValideModal
          visible={showModalAdmin}
          onClose={() => setShowModalAdmin(false)}
        />



        {/* ── STATS ──────────────────────────────── */}
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statNumber}>
              {missionsEnCours > 0 ? missionsEnCours : missionsEnAttente}
            </Text>
            <Text style={styles.statLabel}>
              {missionsEnCours > 0 ? "En cours" : "En attente"}
            </Text>
          </View>
          <View style={[styles.statBox, styles.statBoxCenter]}>
            <Text style={styles.statNumber}>{missionsToday}</Text>
            <Text style={styles.statLabel}>Livré aujourd'hui</Text>
          </View>
        </View>

        {/* ── REVENUS DU JOUR ────────────────────── */}
        <View style={styles.revenusJourCard}>
          <Text style={styles.revenusJourTitle}>Aujourd'hui</Text>
          <View style={styles.revenusJourRow}>
            <View>
              <Text style={styles.revenusJourLabel}>Montant brut</Text>
              <Text style={styles.revenusJourValue}>
                {revenusJour?.totalBrutJour?.toLocaleString() ?? 0} FCFA
              </Text>
            </View>
            <View style={styles.revenusJourDivider} />
            <View>
              <Text style={styles.revenusJourLabel}>Commission due</Text>
              <Text style={[styles.revenusJourValue, { color: "#dc2626" }]}>
                {revenusJour?.totalCommissionJour?.toLocaleString() ?? 0} FCFA
              </Text>
            </View>
            <View style={styles.revenusJourDivider} />
            <View>
              <Text style={styles.revenusJourLabel}>Net du jour</Text>
              <Text style={[styles.revenusJourValue, { color: "#16a34a" }]}>
                {revenusJour?.netJour?.toLocaleString() ?? 0} FCFA
              </Text>
            </View>
          </View>
        </View>

        {/* ── SECTION MISSIONS ───────────────────── */}
        <View style={styles.sectionHeader}>
          <Text
            style={[
              styles.sectionTitle,
              { color: isDark ? "#ffffff" : "#0f172a" }
            ]}
          >MISSIONS DISPONIBLES</Text>
           {!loading && (
            <View style={styles.badge}>
              <Text
                style={[
                  styles.badgeText,
                  { color: isDark ? "#fdba74" : PRIMARY }
                ]} >
                {missionsActives.length}
              </Text>           
               </View>
          )}
        </View>

        {/* ── LISTE MISSIONS ─────────────────────── */}
        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.loadingText}>Chargement des missions…</Text>
          </View>
        ) : missionsActives.length > 0 ? (
          missionsActives.map((mission) => (
            <View key={mission.id} style={styles.missionCard}>
              <View style={styles.cardAccent} />

              {/* HEADER CARD */}
              <View style={styles.missionHeader}>
                <View style={styles.missionIdBadge}>
                  <Text style={styles.missionIdText}>
                    Commande N: {mission.commande.id}
                  </Text>
                </View>
                {mission.statut !== "en_attente" ? (
                  <TouchableOpacity
                    style={styles.btnDetail}
                    onPress={() => setSelectedMission(mission)}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.btnDetailText}>Voir détails</Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.btnDetailLocked}>
                    <Text style={styles.btnDetailLockedText}>🔒 Détails</Text>
                  </View>
                )}
              </View>

              <View style={styles.divider} />

              {/* ROUTE */}
              <View style={styles.routeRow}>
                <View style={styles.routePin}>
                  <View style={[styles.pinDot, styles.pinDotGreen]} />
                  <View style={styles.pinLine} />
                  <View style={[styles.pinDot, styles.pinDotPrimary]} />
                </View>
                <View style={styles.routeAddresses}>
                  <Text style={styles.routeLabel}>Expédition</Text>
                  <Text style={styles.routeAddress} numberOfLines={1}>
                    {mission.commande.client.adresse}
                  </Text>
                  <View style={styles.routeGap} />
                  <Text style={styles.routeLabel}>Destination</Text>
                  <Text style={styles.routeAddress} numberOfLines={1}>
                    {mission.commande.client.adresseLivraison}
                  </Text>
                </View>
              </View>

              <View style={styles.divider} />

              {/* CLIENT */}
              <View style={styles.clientRow}>
                {mission.statut !== "en_attente" ? (
                  <>
                    <View style={styles.clientAvatar}>
                      <Text style={styles.clientAvatarText}>
                        {mission.commande.client.nom?.[0] ?? "?"}
                      </Text>
                    </View>
                    <View style={styles.clientInfo}>
                      <Text style={styles.clientName}>
                        {mission.commande.client.nom}{" "}
                        {mission.commande.client.prenom}
                      </Text>
                      <Text style={styles.clientPhone}>
                        {mission.commande.client.telephone}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.btnCall}
                      onPress={() => callClient(mission.commande.client.telephone)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.btnCallIcon}>📞</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <View style={styles.clientLockedRow}>
                    <Text style={styles.clientLockedIcon}>🔒</Text>
                    <Text style={styles.clientLockedText}>
                      Infos client disponibles après acceptation
                    </Text>
                  </View>
                )}
              </View>
              {/* PRIX */}
              <View style={styles.priceRow}>
                <Text style={styles.priceLabel}>Montant de la course</Text>
                <Text style={styles.priceValue}>
                  {mission.commande.montant.toLocaleString()} FCFA
                </Text>
              </View>

              {/* ACTIONS */}
              <View style={styles.actionRow}>
                {mission.statut === "en_attente" && (
                  <TouchableOpacity
                    style={styles.btnAccept}
                    onPress={() => handleAcceptMission(mission)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.btnAcceptText}>✓ Accepter</Text>
                  </TouchableOpacity>
                )}

                {/* ✅ CORRIGÉ — livreurId inclus dans le push */}
                {mission.statut === "en_cours" && (
                  <View style={styles.enCoursContainer}>
                    <TouchableOpacity
                      onPress={() =>
                        router.push({
                          pathname: "/maps",
                          params: {
                            livraisonId: String(mission.id),
                            livreurId: String((mission as any).livreurId ?? ""),
                            adresseCollecte: mission.commande.client.adresse,
                            adresseLivraison: mission.commande.client.adresseLivraison,
                            nomClient: `${mission.commande.client.nom} ${mission.commande.client.prenom}`,
                            telephoneClient: mission.commande.client.telephone ?? "",
                            telephoneDestinataire: mission.commande.client.telephoneDestinataire ?? "",
                          },
                        })
                      }
                      activeOpacity={0.85}
                    >
                      <Text style={styles.enCoursText}>
                        🚚 Livraison en cours...
                      </Text>
                    </TouchableOpacity>
                    <ActivityIndicator size="small" color="#00C851" />
                  </View>
                )}

                {mission.statut === "livree" && (
                  <Text style={{ color: "green" }}>✅ Livré</Text>
                )}

                {mission.statut === "en_attente" && (
                  <TouchableOpacity
                    style={styles.btnRefuse}
                    onPress={() => handleCancelMission(mission)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.btnRefuseText}>✕ Refuser</Text>
                  </TouchableOpacity>
                )}

                {mission.statut === "en_cours" && (
                  <TouchableOpacity
                    style={styles.btnRefuses}
                    onPress={() => handleCancelMission(mission)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.btnRefusesText}>Annuler la course</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ))
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>📭</Text>
            <Text style={styles.emptyTitle}>Aucune mission</Text>
            <Text style={styles.emptySubtitle}>
              Vous serez notifié dès qu'une mission sera disponible.
            </Text>
          </View>
        )}

        {/* ── MODAL DÉTAIL ───────────────────────── */}
        <Modal visible={!!selectedMission} transparent animationType="slide">
          <View style={styles.modalOverlay}>
            <View style={styles.modalSheet}>
              <View style={styles.modalHandle} />

              {selectedMission && (
                <>
                  <Text style={styles.modalTitle}>
                    Commande #{selectedMission.commande.id}
                  </Text>

                  <View style={styles.modalSection}>
                    <Text style={styles.modalSectionLabel}>CLIENT</Text>
                    <Text style={styles.modalValue}>
                      {selectedMission.commande.client.nom}{" "}
                      {selectedMission.commande.client.prenom}
                    </Text>
                  </View>

                  <View style={styles.modalRow}>
                    <View style={styles.modalField}>
                      <Text style={styles.modalSectionLabel}>TÉLÉPHONE</Text>
                      <Text style={styles.modalValue}>
                        {selectedMission.commande.client.telephone}
                      </Text>
                    </View>
                    <View style={styles.modalField}>
                      <Text style={styles.modalSectionLabel}>
                        Tel DESTINATAIRE
                      </Text>
                      <Text style={styles.modalValue}>
                        {selectedMission.commande.client
                          .telephoneDestinataire ?? "—"}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.modalSection}>
                    <Text style={styles.modalSectionLabel}>
                      ADRESSE D'ENLÈVEMENT
                    </Text>
                    <Text style={styles.modalValue}>
                      {selectedMission.commande.client.adresse}
                    </Text>
                  </View>

                  <View style={styles.modalSection}>
                    <Text style={styles.modalSectionLabel}>
                      ADRESSE DE LIVRAISON
                    </Text>
                    <Text style={styles.modalValue}>
                      {selectedMission.commande.client.adresseLivraison}
                    </Text>
                  </View>

                  <View style={styles.modalAmountBox}>
                    <Text style={styles.modalAmountLabel}>Montant total</Text>
                    <Text style={styles.modalAmountValue}>
                      {selectedMission.commande.montant.toLocaleString()} FCFA
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={styles.closeBtn}
                    onPress={() => setSelectedMission(null)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.closeBtnText}>Fermer</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        </Modal>
      </ScrollView>
    </>
  );
}

/* ─────────────────────────────────────────────────
   STYLES
───────────────────────────────────────────────── */
const BG = "#faf9f9e8";
const SURFACE = "#ffffff";
const SURFACE2 = "#f9fafb";
const BORDER = "#e5e7eb";
const PRIMARY = "#f97316";
const PRIMARY_DIM = "#fff7ed";
const GREEN = "#16a34a";
const RED = "#dc2626";
const TEXT = "#0f172a";
const TEXT_SEC = "#475569";
const TEXT_MUT = "#0f0f0fff";

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG },
  inner: { padding: 24, paddingTop: 0, paddingBottom: 40 },
  headerAccent: {
    height: 18,
    backgroundColor: Colors.primary,
    marginHorizontal: -24,
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
    marginTop: 12
  },

  fixedHeader: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 999,
    backgroundColor: "#ffffff",
    paddingHorizontal: 20,
    paddingBottom: 18,

    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",

    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: {
      width: 0,
      height: 4,
    },

    elevation: 8,
  },

  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  expressImage: {
    width: 86,
    height: 46,
    borderRadius: 12,
  },


  enCoursContainer: { flexDirection: "row", alignItems: "center", gap: 10 },
  enCoursText: { color: "#00C851", fontWeight: "bold" },
  greeting: {
    color: TEXT_SEC,
    fontSize: 16,
    letterSpacing: 0.4,
  },
  name: { color: TEXT, fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: PRIMARY,
    shadowOpacity: 0.45,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },

  },
  avatar1: {
    flexDirection: "row",
    gap: 10


  },

  names: {
    marginTop: 18

  },
  avatarText: {
    fontWeight: "900",
    color: "#000",
    fontSize: 15,
    letterSpacing: 0.5,
  },

  btnDetailLocked: {
    backgroundColor: "#f1f5f9",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  btnDetailLockedText: {
    color: "#94a3b8",
    fontSize: 12,
    fontWeight: "600",
  },

  statusCard: {
    backgroundColor: "#ffffff",
    padding: 4,
    borderRadius: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#f1f5f9",
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 20, paddingLeft: 70 },
  brandIcon: {
    width: 32, height: 32, borderRadius: 8,
    backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  brandText: { color: Colors.text, fontWeight: '800', fontSize: 13, letterSpacing: 1.5 },
  statusLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  dotGreen: {
    backgroundColor: GREEN,
    shadowColor: GREEN,
    shadowOpacity: 0.8,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
  },
  dotRed: {
    backgroundColor: RED,
    shadowColor: RED,
    shadowOpacity: 0.8,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
  },

  clientLockedRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 4,
  },
  clientLockedIcon: { fontSize: 14 },
  clientLockedText: {
    color: "#92400e",
    fontSize: 12,
    fontWeight: "600",
    fontStyle: "italic",
  },
  statusLabel: {
    color: TEXT_MUT,
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  statusValue: { fontSize: 16, fontWeight: "700" },
  textGreen: { color: GREEN },
  textRed: { color: RED },

  statsRow: { flexDirection: "row", gap: 10, marginBottom: 10 },
  statBox: {
    flex: 1,
    backgroundColor: SURFACE,
    borderRadius: 14,
    padding: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: BORDER,
  },
  statBoxCenter: { borderColor: PRIMARY_DIM, backgroundColor: "#ffffffff" },
  statNumber: {
    color: TEXT,
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  statLabel: {
    color: TEXT_MUT,
    fontSize: 10,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    marginTop: 2,
    textAlign: "center",
  },

  revenusJourCard: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  revenusJourTitle: {
    fontSize: 11,
    fontWeight: "800",
    color: "#475569",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 12,
  },
  revenusJourRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  revenusJourLabel: {
    fontSize: 10,
    color: "#94a3b8",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  revenusJourValue: { fontSize: 15, fontWeight: "800", color: "#f97316" },
  revenusJourDivider: { width: 1, height: 36, backgroundColor: "#e5e7eb" },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
  },
  sectionTitle: {
    color: TEXT_MUT,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,

  },
  badge: {
    backgroundColor: PRIMARY_DIM,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 20,
  },
  badgeText: { color: PRIMARY, fontSize: 10, fontWeight: "800" },

  loadingBox: { alignItems: "center", paddingVertical: 48, gap: 12 },
  loadingText: { color: TEXT_MUT, fontSize: 13 },

  emptyState: { alignItems: "center", paddingVertical: 56, gap: 8 },
  emptyIcon: { fontSize: 42 },
  emptyTitle: { color: TEXT, fontSize: 18, fontWeight: "700", marginTop: 4 },
  emptySubtitle: {
    color: TEXT_MUT,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 20,
    maxWidth: 260,
  },

  missionCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
    borderWidth: 1,
    borderColor: "#f1f5f9",
  },
  cardAccent: {
    height: 4,
    backgroundColor: PRIMARY,
    width: "30%",
    borderTopLeftRadius: 16,
  },
  missionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 10,
  },
  missionIdBadge: {
    backgroundColor: SURFACE2,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: BORDER,
  },
  missionIdText: {
    color: PRIMARY,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  btnDetail: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: "#3b82f6",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  btnDetailText: { color: "#60a5fa", fontSize: 12, fontWeight: "600" },

  divider: { height: 1, backgroundColor: BORDER, marginHorizontal: 18 },

  routeRow: {
    flexDirection: "row",
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 12,
  },
  routePin: { alignItems: "center", paddingTop: 3, gap: 2 },
  pinDot: { width: 10, height: 10, borderRadius: 5 },
  pinDotGreen: { backgroundColor: GREEN },
  pinDotPrimary: { backgroundColor: PRIMARY },
  pinLine: { width: 2, height: 26, backgroundColor: BORDER, borderRadius: 1 },
  routeAddresses: { flex: 1 },
  routeGap: { height: 10 },
  routeLabel: {
    color: TEXT_MUT,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    marginBottom: 1,
  },
  routeAddress: { color: TEXT, fontSize: 13, fontWeight: "500", lineHeight: 18 },

  clientRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 15,
    paddingVertical: 14,
    gap: 12,
  },
  clientAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: SURFACE2,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: "center",
    justifyContent: "center",
  },
  clientAvatarText: { color: PRIMARY, fontWeight: "800", fontSize: 15 },
  clientInfo: { flex: 1 },
  clientName: { color: TEXT, fontSize: 14, fontWeight: "700", marginBottom: 2 },
  clientPhone: { color: TEXT_SEC, fontSize: 12 },
  btnCall: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#35dd13ff",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#4ff10eff",
  },
  btnCallIcon: { fontSize: 16 },

  priceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 15,
    paddingVertical: 12,
  },
  priceLabel: {
    color: "#030303ff",
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    fontWeight: "400",
  },
  priceValue: {
    color: PRIMARY,
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: -0.5,
  },

  actionRow: { flexDirection: "row", gap: 10, padding: 14, paddingTop: 12 },
  btnAccept: {
    flex: 1,
    backgroundColor: PRIMARY,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
    shadowColor: PRIMARY,
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  btnAcceptText: {
    fontWeight: "800",
    color: "#fff",
    fontSize: 14,
    letterSpacing: 0.3,
  },
  btnRefuse: {
    flex: 1,
    backgroundColor: "#fff",
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#7f1d1d",
  },
  btnRefuses: {
    flex: 1,
    backgroundColor: "#fff",
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#7f1d1d",
  },
  btnRefuseText: { color: "#f87171", fontWeight: "700", fontSize: 14 },
  btnRefusesText: { color: "#f87171", fontWeight: "900", fontSize: 12 },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 36,
    borderWidth: 1,
    borderColor: BORDER,
    borderBottomWidth: 0,
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: BORDER,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 20,
  },
  modalTitle: {
    color: TEXT,
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: -0.4,
    marginBottom: 20,
  },
  modalSection: { marginBottom: 16 },
  modalRow: { flexDirection: "row", gap: 16, marginBottom: 16 },
  modalField: { flex: 1 },
  modalSectionLabel: {
    color: TEXT_MUT,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  modalValue: { color: TEXT, fontSize: 14, fontWeight: "500", lineHeight: 20 },
  modalAmountBox: {
    backgroundColor: "#1a1408",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: PRIMARY_DIM,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
    marginBottom: 20,
  },
  modalAmountLabel: {
    color: TEXT_MUT,
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  modalAmountValue: {
    color: PRIMARY,
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: -0.5,
  },
  closeBtn: {
    backgroundColor: SURFACE2,
    padding: 14,
    borderRadius: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: BORDER,
  },
  closeBtnText: { color: TEXT_SEC, fontWeight: "700", fontSize: 14 },
  // ── Pulsing badge ──
  pulsingBadge: {
    backgroundColor: "#fff7ed",
    borderWidth: 1.5,
    borderColor: "#f97316",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  pulsingBadgeText: {
    color: "#f97316",
    fontSize: 12,
    fontWeight: "800",
  },

  // ── Modal admin ──
  adminModalBox: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    padding: 24,
    marginHorizontal: 24,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  adminModalIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#fff7ed",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  adminModalTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 8,
    textAlign: "center",
  },
  adminModalSubtitle: {
    fontSize: 13,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 20,
  },
  adminContactCard: {
    width: "100%",
    backgroundColor: "#f9fafb",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    padding: 16,
    marginBottom: 20,
  },
  adminContactLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: "#94a3b8",
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: 12,
  },
  adminContactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
  },
  adminContactIcon: { fontSize: 22 },
  adminContactType: {
    fontSize: 11,
    color: "#94a3b8",
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  adminContactValue: {
    fontSize: 14,
    color: "#0f172a",
    fontWeight: "700",
  },
  adminDivider: {
    height: 1,
    backgroundColor: "#e5e7eb",
    marginVertical: 2,
  },
  adminCloseBtn: {
    width: "100%",
    backgroundColor: "#f1f5f9",
    padding: 14,
    borderRadius: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  adminCloseBtnText: {
    color: "#475569",
    fontWeight: "700",
    fontSize: 14,
  },
});