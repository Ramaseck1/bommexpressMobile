import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  ScrollView, StyleSheet, ActivityIndicator, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Colors } from '@/constants/theme';
import { authAPI, storage, UpdateUserPayload } from '@/services/api';
import { getProfil } from '@/services/apiLivreur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface FormState {
  nom: string;
  prenom: string;
  telephone: string;
  email: string;
  adresse: string;
}

export default function EditProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [form, setForm] = useState<FormState>({
    nom: '', prenom: '', telephone: '', email: '', adresse: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const profil = await getProfil();
        setForm({
          nom: profil.nom ?? '',
          prenom: profil.prenom ?? '',
          telephone: profil.telephone ?? '',
          email: profil.email ?? '',
          adresse: '',          // à compléter si le champ existe dans le profil
        });
      } catch {
        // Fallback cache
        const cached = await storage.getUser();
        if (cached) {
          setForm({
            nom: cached.nom ?? '',
            prenom: cached.prenom ?? '',
            telephone: cached.telephone ?? '',
            email: cached.email ?? '',
            adresse: '',
          });
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      // N'envoyer que les champs non vides
      const payload: UpdateUserPayload = {};
      if (form.nom.trim())       payload.nom = form.nom.trim();
      if (form.prenom.trim())    payload.prenom = form.prenom.trim();
      if (form.telephone.trim()) payload.telephone = form.telephone.trim();
      if (form.email.trim())     payload.email = form.email.trim();
      if (form.adresse.trim())   payload.adresse = form.adresse.trim();

      const updated = await authAPI.updateUser(payload);
      await storage.setUser(updated);
      router.back();

      Alert.alert('Succès', 'Profil mis à jour avec succès', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (e: any) {
      Alert.alert('Erreur', e.message || 'Impossible de mettre à jour le profil');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={Colors.primary} size="large" />
      </View>
    );
  }

  const fields: { key: keyof FormState; label: string; placeholder: string; keyboard?: any; }[] = [
    { key: 'prenom',    label: 'Prénom',    placeholder: 'Votre prénom' },
    { key: 'nom',       label: 'Nom',       placeholder: 'Votre nom' },
    { key: 'telephone', label: 'Téléphone', placeholder: '+221 XX XXX XX XX', keyboard: 'phone-pad' },
    { key: 'email',     label: 'Email',     placeholder: 'votre@email.com', keyboard: 'email-address' },
    { key: 'adresse',   label: 'Adresse',   placeholder: 'Votre adresse' },
  ];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.inner, { paddingTop: insets.top + 12 }]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backArrow}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Informations personnelles</Text>
        <View style={{ width: 40 }} />
      </View>

      <Text style={styles.subtitle}>
        Modifiez vos informations. 
      </Text>

      {/* Champs */}
      <View style={styles.formCard}>
        {fields.map((field, i) => (
          <View
            key={field.key}
            style={[
              styles.fieldWrapper,
              i === fields.length - 1 && { borderBottomWidth: 0 },
            ]}
          >
            <Text style={styles.label}>{field.label}</Text>
            <TextInput
              style={styles.input}
              value={form[field.key]}
              onChangeText={(val) =>
                setForm((prev) => ({ ...prev, [field.key]: val }))
              }
              placeholder={field.placeholder}
              placeholderTextColor={Colors.textMuted}
              keyboardType={field.keyboard ?? 'default'}
              autoCapitalize={
                field.key === 'email' || field.key === 'telephone'
                  ? 'none'
                  : 'words'
              }
            />
          </View>
        ))}
      </View>

      {/* Bouton Mettre à jour */}
      <TouchableOpacity
        style={[styles.saveBtn, saving && { opacity: 0.7 }]}
        onPress={handleSave}
        disabled={saving}
      >
        {saving ? (
          <ActivityIndicator color="#000" />
        ) : (
          <Text style={styles.saveBtnText}>Mettre à jour</Text>
        )}
      </TouchableOpacity>

      {/* Bouton Retour */}
      <TouchableOpacity
        style={styles.cancelBtn}
        onPress={() => router.back()}
        disabled={saving}
      >
        <Text style={styles.cancelBtnText}>Retour sans modifier</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  inner: { padding: 24, paddingBottom: 48 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginBottom: 8,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: Colors.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  backArrow: { color: Colors.text, fontSize: 26, lineHeight: 30 },
  title: { color: Colors.text, fontSize: 18, fontWeight: '800', flex: 1, textAlign: 'center' },
  subtitle: {
    color: Colors.textSecondary, fontSize: 13,
    textAlign: 'center', marginBottom: 24, lineHeight: 18,
  },
  formCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16, overflow: 'hidden', marginBottom: 20,
  },
  fieldWrapper: {
    paddingHorizontal: 16, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  label: {
    color: Colors.textSecondary, fontSize: 11,
    fontWeight: '700', letterSpacing: 0.8,
    textTransform: 'uppercase', marginBottom: 6,
  },
  input: {
    color: Colors.text, fontSize: 16,
    fontWeight: '500', padding: 0,
  },
  saveBtn: {
    backgroundColor: Colors.primary, borderRadius: 14,
    padding: 16, alignItems: 'center', marginBottom: 12,
  },
  saveBtnText: { color: '#000', fontWeight: '900', fontSize: 16 },
  cancelBtn: {
    borderRadius: 14, padding: 16, alignItems: 'center',
    borderWidth: 1, borderColor: Colors.border,
  },
  cancelBtnText: { color: Colors.textSecondary, fontWeight: '600', fontSize: 15 },
});