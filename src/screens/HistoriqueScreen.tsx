import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Modal
} from "react-native";

import { Colors } from "@/constants/theme";
import { getHistorique, HistoriqueItem } from "@/services/apiLivreur";
import { storage } from '@/services/api';
import { useSafeAreaInsets } from 'react-native-safe-area-context';



const filters = ["Tout", "Livré", "Échoué"];

export default function HistoriqueScreen() {

  const [activeFilter, setActiveFilter] = useState("Tout");
  const [deliveries, setDeliveries] = useState<HistoriqueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDelivery, setSelectedDelivery] = useState<HistoriqueItem | null>(null);

  const insets = useSafeAreaInsets();

  // ─── LOAD ─────────────────────────────
  const loadHistorique = async () => {
    try {
      // 1. Afficher le cache d'abord (instantané)
      const cache = await storage.getHistorique();
      if (cache.length > 0) {
        setDeliveries(cache);
        setLoading(false);
      }
      // 2. Charger les données fraîches
      const data = await getHistorique();
      setDeliveries(data);
      await storage.setHistorique(data); // ✅ Mettre le cache à jour
    } catch (error) {
      console.error('Erreur historique :', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadHistorique();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    loadHistorique();
  };


  // ─── FILTRES ───────────────────────────
  const filtered = deliveries.filter(item => {

    // ❌ cacher en_attente
    if (item.statut === "en_attente") return false;

    if (activeFilter === "Tout") return true;

    if (activeFilter === "Livré")
      return item.statut === "livree";

    if (activeFilter === "Échoué")
      return item.statut === "annulee";

    return true;
  });


  // ─── LOADING ───────────────────────────
  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }


  // ─── UI ────────────────────────────────
  return (
    <>

                  <View style={[styles.headerAccent, { marginTop: insets.top }]} />

    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.inner}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >

      

      {/* HEADER */}
      <View style={styles.header}>
        <Text style={styles.title}>Historique</Text>
        <Text style={styles.count}>
          {deliveries.length} livraisons
        </Text>
      </View>

      {/* FILTERS */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.filters}>
          {filters.map(f => (
            <TouchableOpacity
              key={f}
              style={[
                styles.filterBtn,
                activeFilter === f && styles.filterActive
              ]}
              onPress={() => setActiveFilter(f)}
            >
              <Text style={[
                styles.filterText,
                activeFilter === f && styles.filterTextActive
              ]}>
                {f}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>


      {/* LISTE */}
      <View style={styles.list}>
        {filtered.map((d) => (
          <TouchableOpacity
            key={d.id}
            style={styles.item}
            onPress={() => setSelectedDelivery(d)}
          >

            <View style={[
              styles.itemIcon,
              {
                backgroundColor:
                  d.statut === "livree"
                    ? Colors.primary + "30"
                    : "#fee2e2"
              }
            ]}>
              <Text>📦</Text>
            </View>

            <View style={styles.itemContent}>
              <Text style={styles.itemRoute}>
                Commande #{d.commande?.id}
              </Text>

              <Text style={styles.itemTime}>
                {d.commande?.createdAt
                  ? new Date(d.commande.createdAt).toLocaleString()
                  : "Non livrée"}
              </Text>

              <Text style={styles.itemTime}>
                {d.commande?.adresseLivraison}
              </Text>
            </View>

            <View style={styles.itemRight}>
              <Text style={styles.itemPrice}>
                {d.commande?.montant} FCFA
              </Text>

              <Text style={[
                styles.itemStatus,
                {
                  color:
                    d.statut === "livree"
                      ? Colors.success
                      : "#dc2626"
                }
              ]}>
                {d.statut}
              </Text>
            </View>

          </TouchableOpacity>
        ))}
      </View>


      {/* ─── MODAL DETAILS ───────────────────── */}
      <Modal visible={!!selectedDelivery} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>

            {selectedDelivery && (

              <>

                <Text style={styles.modalTitle}>
                  Commande #{selectedDelivery.commande?.id}
                </Text>


                {/* CLIENT */}
                <Text style={styles.modalLabel}>Client</Text>
                <Text style={styles.modalValue}>
                  {selectedDelivery.commande?.client?.nom}{" "}
                  {selectedDelivery.commande?.client?.prenom}
                </Text>


                {/* TELEPHONE */}
                <Text style={styles.modalLabel}>Téléphone</Text>
                <Text style={styles.modalValue}>
                  {selectedDelivery.commande?.client?.telephone}
                </Text>


                {/* TELEPHONE DESTINATAIRE */}
                <Text style={styles.modalLabel}>Téléphone destinataire</Text>
                <Text style={styles.modalValue}>
                  {selectedDelivery.commande?.client?.telephoneDestinataire || "—"}
                </Text>


                {/* ADRESSES */}
                <Text style={styles.modalLabel}>Adresse départ</Text>
                <Text style={styles.modalValue}>
                  {selectedDelivery.commande?.client?.adresse}
                </Text>

                <Text style={styles.modalLabel}>Adresse livraison</Text>
                <Text style={styles.modalValue}>
                  {selectedDelivery.commande?.client?.adresseLivraison}
                </Text>


                {/* MONTANT */}
                <Text style={styles.modalLabel}>Montant</Text>
                <Text style={styles.modalValue}>
                  {selectedDelivery.commande?.montant} FCFA
                </Text>


                {/* DATE LIVRAISON */}
                <Text style={styles.modalLabel}>Livrée le</Text>
                <Text style={styles.modalValue}>
                  {selectedDelivery.dateLivraison
                    ? new Date(selectedDelivery.dateLivraison).toLocaleString()
                    : "-"}
                </Text>


                {/* DATE CREATION SI ANNULÉ */}
                {selectedDelivery.statut === "annulee" && (
                  <>
                    <Text style={styles.modalLabel}>Date de création</Text>
                    <Text style={styles.modalValue}>
                      {selectedDelivery.commande?.createdAt
                        ? new Date(selectedDelivery.commande.createdAt).toLocaleString()
                        : "-"}
                    </Text>
                  </>
                )}


                {/* CLOSE */}
                <TouchableOpacity
                  style={styles.closeBtn}
                  onPress={() => setSelectedDelivery(null)}
                >
                  <Text style={styles.closeText}>Fermer</Text>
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background
  },

 inner: { padding: 24, paddingTop: 0, paddingBottom: 40 },
  headerAccent: {
    height: 18,
    backgroundColor: Colors.primary,
    marginHorizontal: -24,
   },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
    marginTop: 12
  },

  title: {
    fontSize: 30,
    fontWeight: "900",
    color: Colors.text
  },

  count: {
    color: Colors.textSecondary
  },

  filters: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 20
  },

  filterBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Colors.surface
  },

  filterActive: {
    backgroundColor: Colors.primary
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
    marginBottom: 40


  },

  modalBox: {
    backgroundColor: "#fff",
    padding: 25,
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25
  },

  modalTitle: {
    fontSize: 22,
    fontWeight: "900",
    marginBottom: 20
  },

  modalLabel: {
    fontSize: 11,
    color: "#888",
    marginTop: 12,
    textTransform: "uppercase"
  },

  modalValue: {
    fontSize: 16,
    fontWeight: "700",
    marginTop: 4
  },

  closeBtn: {
    marginTop: 25,
    backgroundColor: Colors.primary,
    padding: 14,
    borderRadius: 12,
    alignItems: "center"
  },

  closeText: {
    fontWeight: "800",
    color: "#000"
  },
  filterText: {
    color: Colors.textSecondary
  },

  filterTextActive: {
    color: "#000"
  },

  list: {
    gap: 8
  },

  item: {
    flexDirection: "row",
    backgroundColor: Colors.surface,
    padding: 14,
    borderRadius: 12,
    gap: 12
  },

  itemIcon: {
    width: 44,
    height: 44,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center"
  },

  itemContent: {
    flex: 1
  },

  itemRoute: {
    fontWeight: "700",
    color: Colors.text
  },

  itemTime: {
    fontSize: 12,
    color: Colors.textMuted
  },

  itemRight: {
    alignItems: "flex-end"
  },

  itemPrice: {
    fontWeight: "900",
    color: Colors.primary
  },

  itemStatus: {
    fontWeight: "700"
  }
});