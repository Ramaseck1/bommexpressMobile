import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Modal
} from "react-native";
import { Colors } from "@/constants/theme";
import {
  getRevenus,
  RevenusResponse,
  getRevenusJour,
  RevenusJourResponse,
  getHistoriqueCommissions,
  JourCommission,
} from "@/services/apiLivreur";

import { storage } from '@/services/api';
import { useSafeAreaInsets } from 'react-native-safe-area-context';


export default function FinancesScreen() {
  const [revenus, setRevenus] = useState<RevenusResponse | null>(null);
  const [revenusJour, setRevenusJour] = useState<RevenusJourResponse | null>(null);
  const [historique, setHistorique] = useState<JourCommission[]>([]);
  const [loading, setLoading] = useState(true);
  const [showErrorModal, setShowErrorModal] = useState(false); // ✅ remplace error string
  const insets = useSafeAreaInsets();

  const loadAll = () => {
    // 1. Cache immédiat
    Promise.all([
      storage.getFinances(),
      storage.getFinancesJour(),
      storage.getCommissions(),
    ]).then(([cachedRev, cachedJour, cachedHist]) => {
      if (cachedRev) setRevenus(cachedRev);
      if (cachedJour) setRevenusJour(cachedJour);
      if (cachedHist?.length > 0) setHistorique(cachedHist);
      setLoading(false);
    });

    // 2. Données fraîches
    Promise.all([
      getRevenus().then(async d => { setRevenus(d); await storage.setFinances(d); }),
      getRevenusJour().then(async d => { setRevenusJour(d); await storage.setFinancesJour(d); }),
      getHistoriqueCommissions().then(async d => { setHistorique(d); await storage.setCommissions(d); }),
    ])
      .catch(() => setShowErrorModal(true)) // ✅ affiche le modal au lieu d'un texte
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadAll(); }, []);

  // ... tes helpers formatDate, isToday, etc. restent identiques ...
  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString("fr-FR", {
      weekday: "long", day: "numeric", month: "long",
    });
  const isToday = (dateStr: string) =>
    dateStr === new Date().toISOString().split("T")[0];

  const brut = revenus?.totalBrut ?? 0;
  const commission = revenus?.totalCommission ?? 0;
  const net = revenus?.net ?? 0;
  const brutJour = revenusJour?.totalBrutJour ?? 0;
  const commissionJour = revenusJour?.totalCommissionJour ?? 0;
  const netJour = revenusJour?.netJour ?? 0;
  const livraisonsJour = revenusJour?.nombreLivraisons ?? 0;

  return (
    <>

          <View style={[styles.headerAccent, { marginTop: insets.top }]} />

    <ScrollView style={styles.container} contentContainerStyle={styles.inner}>

      {/* ── MODAL ERREUR SERVICE ✅ ── */}
      <Modal visible={showErrorModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.errorModalBox}>

            <View style={styles.errorModalIconBox}>
              <Text style={{ fontSize: 36 }}>🔌</Text>
            </View>

            <Text style={styles.errorModalTitle}>Service indisponible</Text>
            <Text style={styles.errorModalSubtitle}>
              Impossible de récupérer vos données financières.{"\n"}
              Vérifiez votre connexion internet et réessayez.
            </Text>

            {/* Les données du cache restent affichées en arrière-plan */}
            <View style={styles.errorModalNote}>
              <Text style={styles.errorModalNoteText}>
                💡 Les données affichées sont issues du cache local et peuvent ne pas être à jour.
              </Text>
            </View>

            <View style={styles.errorModalButtons}>
              <TouchableOpacity
                style={styles.errorModalBtnRetry}
                onPress={() => {
                  setShowErrorModal(false);
                  loadAll();
                }}
                activeOpacity={0.85}
              >
                <Text style={styles.errorModalBtnRetryText}>🔄 Réessayer</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.errorModalBtnClose}
                onPress={() => setShowErrorModal(false)}
                activeOpacity={0.85}
              >
                <Text style={styles.errorModalBtnCloseText}>Continuer</Text>
              </TouchableOpacity>
            </View>

          </View>
        </View>
      </Modal>


      {/* ── HEADER ── */}
      <View style={styles.header}>
        <Text style={styles.title}>Finances</Text>
        <Text style={styles.date}>{new Date().toLocaleDateString("fr-FR")}</Text>
      </View>

      {/* ── CARTE AUJOURD'HUI ── */}
      <View style={styles.todayCard}>
        <Text style={styles.todayLabel}>Aujourd'hui</Text>
        {loading ? (
          <ActivityIndicator color={Colors.primary} />
        ) : (
          <View style={styles.todayGrid}>
            <View style={styles.todayItem}>
              <Text style={styles.todaySub}>Brut</Text>
              <Text style={styles.todayValue}>{brutJour.toLocaleString()} FCFA</Text>
            </View>
            <View style={styles.todaySeparator} />
            <View style={styles.todayItem}>
              <Text style={styles.todaySub}>Commission</Text>
              <Text style={[styles.todayValue, { color: "#dc2626" }]}>
                – {commissionJour.toLocaleString()} FCFA
              </Text>
            </View>
            <View style={styles.todaySeparator} />
            <View style={styles.todayItem}>
              <Text style={styles.todaySub}>Net du jour</Text>
              <Text style={[styles.todayValue, { color: "#16a34a" }]}>
                {netJour.toLocaleString()} FCFA
              </Text>
            </View>
          </View>
        )}
      </View>

      {/* ── CARTE TOTAL CUMULÉ ── */}
      <View style={styles.earningsCard}>
        <Text style={styles.earningsLabel}>Total cumulé</Text>
        {loading ? (
          <ActivityIndicator size="large" color={Colors.primary} />
        ) : (
          <>
            <Text style={styles.earningsAmount}>{net.toLocaleString()} FCFA</Text>
            <View style={styles.earningsRow}>
              <View>
                <Text style={styles.earningsSub}>Brut total</Text>
                <Text style={styles.earningsGross}>{brut.toLocaleString()} FCFA</Text>
              </View>
              <View>
                <Text style={styles.earningsSub}>Commission (10%)</Text>
{/*                 <Text style={styles.earningsCommission}>– {commission.toLocaleString()} FCFA</Text>
 */}              </View>
            </View>
          </>
        )}
      </View>

      {/* ── STATS ── */}
      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <Text style={styles.statNumber}>{livraisonsJour}</Text>
          <Text style={styles.statLabel}>Aujourd'hui</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statNumber}>{historique.reduce((sum, h) => sum + h.nombreLivraisons, 0)}</Text>
          <Text style={styles.statLabel}>Total livraisons</Text>
        </View>
      </View>

      {/* ── WARNING ── */}
      <View style={styles.warningBox}>
        <View style={styles.warningDot} />
        <Text style={styles.warningText}>
          Commission automatique de 10% appliquée sur chaque course livrée
        </Text>
      </View>

      {/* ── HISTORIQUE DES COMMISSIONS ── */}
      <Text style={styles.sectionTitle}>HISTORIQUE DES COMMISSIONS</Text>

      {loading ? (
        <ActivityIndicator color="#f97316" style={{ marginVertical: 20 }} />
      ) : historique.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyIcon}>📋</Text>
          <Text style={styles.emptyText}>Aucune commission enregistrée.</Text>
          <Text style={styles.emptyHint}>
            Les commissions apparaissent après chaque livraison confirmée.
          </Text>
        </View>
      ) : (
        historique.map((item) => {
          const accentColor = item.commissionPayee ? "#16a34a" : item.commissionPartielle ? "#ca8a04" : "#f97316";
          const badgeBg = item.commissionPayee ? "#dcfce7" : item.commissionPartielle ? "#fef9c3" : "#fff7ed";
          const badgeColor = item.commissionPayee ? "#15803d" : item.commissionPartielle ? "#854d0e" : "#c2410c";
          const badgeLabel = item.commissionPayee ? "PAYÉE" : item.commissionPartielle ? "PARTIEL" : "NON PAYÉE";

          return (
            <View key={item.date} style={styles.commissionRow}>
              <View style={[styles.commissionAccent, { backgroundColor: accentColor }]} />
              <View style={styles.commissionContent}>
                <View style={styles.commissionTop}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={styles.commissionDate}>
                      {isToday(item.date) ? "Aujourd'hui" : formatDate(item.date)}
                    </Text>
                    <Text style={styles.commissionSub}>
                      {item.nombreLivraisons} livraison{item.nombreLivraisons > 1 ? "s" : ""}
                    </Text>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: badgeBg }]}>
                    <View style={[styles.statusDot, { backgroundColor: accentColor }]} />
                    <Text style={[styles.statusText, { color: badgeColor }]}>{badgeLabel}</Text>
                  </View>
                </View>
                <View style={styles.commissionBottom}>
                  <Text style={styles.commissionLabel}>Commission à payer</Text>
                  <Text style={[styles.commissionAmount, { color: item.commissionPayee ? "#16a34a" : "#dc2626" }]}>
                    {item.totalCommission.toLocaleString()} FCFA
                  </Text>
                </View>
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
    </>
  );
}

/* ── STYLES ─────────────────────────────────────────────────────────────────── */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
 inner: { padding: 24, paddingTop: 0, paddingBottom: 40 },
  headerAccent: {
    height: 18,
    backgroundColor: Colors.primary,
    marginHorizontal: -24,
   },

  // Header
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
    marginTop: 20,
  },
  title: { color: Colors.text, fontSize: 30, fontWeight: "900" },
  date: { color: Colors.textSecondary, fontSize: 13 },

  // Erreur
  errorBox: {
    backgroundColor: "#2A0A0A",
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  errorText: { color: "#FF6666", fontSize: 13, flex: 1 },
  retryBtn: {
    backgroundColor: "#FF4444",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginLeft: 10,
  },
  retryText: { color: "#fff", fontWeight: "700", fontSize: 12 },

  // Carte aujourd'hui
  todayCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  todayLabel: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 14,
  },
  todayGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  todayItem: { flex: 1, alignItems: "center" },
  todaySub: {
    color: "#94a3b8",
    fontSize: 10,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 4,
    textAlign: "center",
  },
  todayValue: {
    color: "#f97316",
    fontSize: 16,
    fontWeight: "900",
    textAlign: "center",
  },
  todaySeparator: { width: 1, height: 44, backgroundColor: "#e5e7eb" },

  // Carte total cumulé
  earningsCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 20,
    marginBottom: 14,
  },
  earningsLabel: { color: Colors.textSecondary, fontSize: 15, marginBottom: 6 },
  earningsAmount: {
    color: Colors.primary,
    fontSize: 32,
    fontWeight: "900",
    lineHeight: 56,
    marginBottom: 26,
  },
  earningsRow: { flexDirection: "row", gap: 32 },
  earningsSub: { color: Colors.textMuted, fontSize: 15 },
  earningsGross: { color: Colors.text, fontWeight: "700", fontSize: 20 },
  earningsCommission: { color: "#FF4444", fontWeight: "700", fontSize: 20 },

  // Stats
  statsRow: { flexDirection: "row", gap: 12, marginBottom: 14 },
  statBox: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 16,
  },
  statNumber: { color: Colors.text, fontSize: 26, fontWeight: "900" },
  statLabel: { color: Colors.textMuted, fontSize: 12, marginTop: 4 },

  // Warning
  warningBox: {
    backgroundColor: "#2A0A0A",
    borderRadius: 12,
    padding: 14,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 24,
  },
  warningDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#FF4444",
    marginTop: 4,
  },
  warningText: { color: "#FF6666", fontSize: 13, flex: 1, lineHeight: 18 },

  // Section title
  sectionTitle: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    marginBottom: 12,
  },

  // Empty state
  emptyBox: { alignItems: "center", paddingVertical: 32 },
  emptyIcon: { fontSize: 32, marginBottom: 8 },
  emptyText: { color: "#94a3b8", fontSize: 14, fontWeight: "600", marginBottom: 4 },
  emptyHint: { color: "#cbd5e1", fontSize: 12, textAlign: "center", paddingHorizontal: 20 },

  // Ligne commission
  commissionRow: {
    flexDirection: "row",
    backgroundColor: "#ffffff",
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    overflow: "hidden",
  },
  commissionAccent: { width: 4 },
  commissionContent: { flex: 1, padding: 14 },
  commissionTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 10,
  },
  commissionDate: {
    color: "#0f172a",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 3,
    textTransform: "capitalize",
  },
  commissionSub: { color: "#64748b", fontSize: 11 },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 10, fontWeight: "800", letterSpacing: 0.5 },
  commissionBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
  },
  commissionLabel: {
    color: "#94a3b8",
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  commissionAmount: { fontSize: 16, fontWeight: "900", letterSpacing: -0.3 },
  // ── Modal erreur service ──
modalOverlay: {
  flex: 1,
  backgroundColor: "rgba(0,0,0,0.6)",
  justifyContent: "center",
  alignItems: "center",
  padding: 24,
},
errorModalBox: {
  backgroundColor: "#ffffff",
  borderRadius: 24,
  padding: 24,
  width: "100%",
  alignItems: "center",
  shadowColor: "#000",
  shadowOpacity: 0.2,
  shadowRadius: 20,
  shadowOffset: { width: 0, height: 8 },
  elevation: 10,
},
errorModalIconBox: {
  width: 72,
  height: 72,
  borderRadius: 36,
  backgroundColor: "#fff7ed",
  alignItems: "center",
  justifyContent: "center",
  marginBottom: 16,
  borderWidth: 2,
  borderColor: "#fed7aa",
},
errorModalTitle: {
  fontSize: 20,
  fontWeight: "900",
  color: "#0f172a",
  marginBottom: 8,
  textAlign: "center",
},
errorModalSubtitle: {
  fontSize: 13,
  color: "#64748b",
  textAlign: "center",
  lineHeight: 20,
  marginBottom: 16,
},
errorModalNote: {
  backgroundColor: "#f8fafc",
  borderRadius: 12,
  padding: 12,
  borderWidth: 1,
  borderColor: "#e2e8f0",
  marginBottom: 20,
  width: "100%",
},
errorModalNoteText: {
  fontSize: 12,
  color: "#475569",
  lineHeight: 18,
  textAlign: "center",
},
errorModalButtons: {
  width: "100%",
  gap: 10,
},
errorModalBtnRetry: {
  backgroundColor: "#f97316",
  padding: 14,
  borderRadius: 14,
  alignItems: "center",
  shadowColor: "#f97316",
  shadowOpacity: 0.3,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 4 },
},
errorModalBtnRetryText: {
  color: "#fff",
  fontWeight: "800",
  fontSize: 14,
},
errorModalBtnClose: {
  backgroundColor: "#f1f5f9",
  padding: 14,
  borderRadius: 14,
  alignItems: "center",
  borderWidth: 1,
  borderColor: "#e2e8f0",
},
errorModalBtnCloseText: {
  color: "#475569",
  fontWeight: "700",
  fontSize: 14,
},
});