import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView,
  StyleSheet, ActivityIndicator, Alert,Modal
} from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Colors } from '@/constants/theme';
import { storage, authAPI } from '@/services/api';
import { getProfil, toggleDisponibilite, ProfilLivreur } from '@/services/apiLivreur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SupportModal from './SupportModal'; // adapte le chemin
import NetInfo from '@react-native-community/netinfo';


export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [profil, setProfil] = useState<ProfilLivreur | null>(null);
  const [loading, setLoading] = useState(true);
  const [togglingDispo, setTogglingDispo] = useState(false);
  const [supportVisible, setSupportVisible] = useState(false);
  const [showNoInternetModal, setShowNoInternetModal] = useState(false);


  

  // Recharge le profil à chaque fois qu'on revient sur l'écran
  const loadProfil = async () => {
    setLoading(true);
    try {
      const data = await getProfil();
      setProfil(data);
      await storage.setUser(data);
    } catch (e) {
      // Fallback cache
      const cached = await storage.getUser();
      if (cached) setProfil(cached);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadProfil();
    }, [])
  );

  const handleToggleDispo = async () => {
    if (togglingDispo || !profil) return;
    setTogglingDispo(true);
    try {
      const updated = await toggleDisponibilite();
      setProfil((prev) =>
        prev
          ? {
              ...prev,
              livreur: prev.livreur
                ? { ...prev.livreur, disponible: updated.disponible }
                : prev.livreur,
            }
          : prev
      );
    } catch (e) {
      Alert.alert('Erreur', 'Impossible de changer la disponibilité');
    } finally {
      setTogglingDispo(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={Colors.primary} size="large" />
      </View>
    );
  }

  const disponible = profil?.livreur?.disponible ?? false;
  const profilValide = profil?.livreur?.profilValide ?? false;

  const initials =
    (profil?.prenom?.[0]?.toUpperCase() ?? '') +
    (profil?.nom?.[0]?.toUpperCase() ?? '');

  const menuItems = [
    {
      label: 'Informations personnelles',
      active: true,
      onPress: () => router.push('/editprofile'),
    },
   /*  {
      label: 'Notifications',
      active: false,
      onPress: undefined,
    }, */
    {
      label: 'Changer mot de passe',
      active: true,
      onPress: () => router.push('/forgetpassword'),
    },
     {
    label: 'Support / Aide',
    active: true,
    onPress: () => setSupportVisible(true),  // ← ouvre le modal
  },
  ];

  return (
    <>
          <View style={[styles.headerAccent, { marginTop: insets.top }]} />

    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.inner}
      showsVerticalScrollIndicator={false}
    >

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Mon Profil</Text>

        {/* Badge disponibilité — cliquable */}
        <TouchableOpacity
          style={[
            styles.activeBadge,
            { backgroundColor: disponible ? '#1A3A1A' : '#3A1A1A' },
          ]}
          onPress={handleToggleDispo}
          disabled={togglingDispo}
        >
          {togglingDispo ? (
            <ActivityIndicator size="small" color={disponible ? Colors.success : '#FF4444'} />
          ) : (
            <Text
              style={[
                styles.activeBadgeText,
                { color: disponible ? Colors.success : '#FF4444' },
              ]}
            >
              {disponible ? 'ACTIF' : 'INACTIF'}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Avatar */}
      <View style={styles.avatarSection}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>

        <Text style={styles.name}>
          {profil?.prenom} {profil?.nom}
        </Text>

        {profil?.telephone ? (
          <Text style={styles.phone}>{profil.telephone}</Text>
        ) : null}

        {/* Badge profil vérifié/non vérifié */}
        <View
          style={[
            styles.verifiedBadge,
            {
              backgroundColor: profilValide
                ? Colors.primary + '25'
                : '#FF444415',
            },
          ]}
        >
          <Text
            style={[
              styles.verifiedText,
              { color: profilValide ? Colors.primary : '#FF4444' },
            ]}
          >
            {profilValide ? '✓ Livreur vérifié' : '✗ Livreur non vérifié'}
          </Text>
        </View>
      </View>

      {/* Menu */}
      <View style={styles.menu}>
        {menuItems.map((item, i) => (
          <TouchableOpacity
            key={i}
            style={[
              styles.menuItem,
              i === menuItems.length - 1 && { borderBottomWidth: 0 },
            ]}
            onPress={item.onPress}
            disabled={!item.active}
            activeOpacity={item.active ? 0.7 : 1}
          >
            <View
              style={[
                styles.menuDot,
                item.active && { backgroundColor: Colors.primary },
              ]}
            />
            <Text
              style={[
                styles.menuLabel,
                !item.active && { color: Colors.textSecondary },
              ]}
            >
              {item.label}
            </Text>
            {item.active && (
              <Text style={styles.menuArrow}>›</Text>
            )}
          </TouchableOpacity>
        ))}
      </View>

      {/* Logout */}
      <TouchableOpacity
        style={styles.logoutBtn}
        onPress={async () => {
          await storage.clear();
          router.replace('/login');
        }}
      >
        <Text style={styles.logoutText}>Se déconnecter</Text>
      </TouchableOpacity>
    </ScrollView>
      <SupportModal
      visible={supportVisible}
      onClose={() => setSupportVisible(false)}
    />
     </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  inner: { padding: 24, paddingTop: 0, paddingBottom: 40 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background },
  headerAccent: {
    height: 18,
    backgroundColor: Colors.primary,
    marginHorizontal: -24,
   },
  header: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 28,
    marginTop: 12,
  },
  title: { color: Colors.text, fontSize: 28, fontWeight: '900' },
  activeBadge: {
    borderRadius: 6, paddingHorizontal: 10,
    paddingVertical: 5, minWidth: 70,
    alignItems: 'center', justifyContent: 'center',
  },
  activeBadgeText: { fontWeight: '800', fontSize: 11, letterSpacing: 1 },
  avatarSection: { alignItems: 'center', marginBottom: 32 },
  avatar: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  avatarText: { color: '#000', fontWeight: '900', fontSize: 26 },
  name: { color: Colors.text, fontSize: 22, fontWeight: '900', marginBottom: 4 },
  phone: { color: Colors.textSecondary, fontSize: 14, marginBottom: 10 },
  verifiedBadge: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6 },
  verifiedText: { fontWeight: '700', fontSize: 13 },
  menu: {
    backgroundColor: Colors.surface, borderRadius: 16,
    overflow: 'hidden', marginBottom: 24,
  },
  menuItem: {
    flexDirection: 'row', alignItems: 'center',
    padding: 16, gap: 12,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  menuDot: {
    width: 8, height: 8, borderRadius: 4,
    backgroundColor: Colors.border,
  },
  menuLabel: { flex: 1, color: Colors.text, fontSize: 15, fontWeight: '500' },
  menuArrow: { color: Colors.textMuted, fontSize: 20 },
  logoutBtn: {
    backgroundColor: '#2A0A0A', borderRadius: 14,
    padding: 16, alignItems: 'center',
  },
  logoutText: { color: '#FF4444', fontWeight: '800', fontSize: 15 },
});