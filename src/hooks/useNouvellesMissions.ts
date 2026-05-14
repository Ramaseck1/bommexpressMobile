// hooks/useNouvellesMissions.ts
import { useEffect, useRef } from "react";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import { Platform } from "react-native";
import { getMissions, Mission } from "@/services/apiLivreur";

// ── Config : son + badge + alerte ──────────────────────────
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,   // ← remplace shouldShowAlert
    shouldShowList: true,     // ← nouveau champ requis
  }),
});

async function demanderPermissions() {
  if (!Device.isDevice) return false;

  const existingPermissions: any =
    await Notifications.getPermissionsAsync();

  let finalStatus =
    existingPermissions.status;

  if (finalStatus !== "granted") {
    const requestedPermissions: any =
      await Notifications.requestPermissionsAsync();

    finalStatus =
      requestedPermissions.status;
  }

  if (finalStatus !== "granted") {
    console.warn("❌ Permission notifications refusée");
    return false;
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(
      "nouvelles-missions",
      {
        name: "Nouvelles missions",
        importance:
          Notifications.AndroidImportance.MAX,
        sound: "default",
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
      body: `Vous avez ${nombre} nouvelle${nombre > 1 ? "s" : ""} mission${nombre > 1 ? "s" : ""} en attente.`,
      sound: "default",       // ← déclenche le son
      badge: nombre,
      data: { screen: "home" },
    },
    trigger: null,             // ← immédiat
  });
}

export function useNouvellesMissions(
  onNouvellesMissions: (missions: Mission[]) => void,
  intervalMs = 15000           // poll toutes les 15s
) {
  // IDs connus au dernier check
  const idsConnus = useRef<Set<number>>(new Set());
  const initialisé = useRef(false);

  useEffect(() => {
    demanderPermissions();

    const check = async () => {
      try {
        const missions = await getMissions();
        const enAttente = missions.filter(m => m.statut === "en_attente");

        if (!initialisé.current) {
          // Premier chargement → mémoriser sans notifier
          enAttente.forEach(m => idsConnus.current.add(m.id));
          initialisé.current = true;
          onNouvellesMissions(missions);
          return;
        }

        // Détecter les nouvelles missions
        const nouvelles = enAttente.filter(m => !idsConnus.current.has(m.id));

        if (nouvelles.length > 0) {
          nouvelles.forEach(m => idsConnus.current.add(m.id));
          await envoyerNotification(nouvelles.length);
        }

        // Nettoyer les IDs des missions disparues
        const idsActuels = new Set(enAttente.map(m => m.id));
        idsConnus.current.forEach(id => {
          if (!idsActuels.has(id)) idsConnus.current.delete(id);
        });

        onNouvellesMissions(missions);
      } catch (err) {
        console.log("Erreur polling missions:", err);
      }
    };

    check(); // appel immédiat au montage
    const interval = setInterval(check, intervalMs);

    return () => clearInterval(interval); // cleanup
  }, []);
}