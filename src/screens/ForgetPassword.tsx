// app/forgot-password.tsx
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform,
  ScrollView, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Colors } from '@/constants/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { passwordResetAPI } from '@/services/api';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [identifier, setIdentifier] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState('');

  const handleSendCode = async () => {
    if (!identifier.trim()) {
      setFieldError('Numéro de téléphone ou email requis');
      return;
    }
    setFieldError('');
    setError('');
    setLoading(true);
    try {
      await passwordResetAPI.requestCode({ identifier: identifier.trim() });
      // On passe l'identifier à la page suivante via les params
      router.push({ pathname: '/passwordverifie', params: { identifier: identifier.trim() } });
    } catch (e: any) {
      setError(e.message || 'Erreur lors de l\'envoi du code');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
        <View style={[styles.headerAccent, { marginTop: insets.top }]} />

        {/* Header */}
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backIcon}>←</Text>
          <Text style={styles.backText}>Retour</Text>
        </TouchableOpacity>

        <View style={styles.iconCircle}>
          <Text style={{ fontSize: 28 }}>🔐</Text>
        </View>

        <Text style={styles.title}>Mot de passe{'\n'}oublié ?</Text>
        <Text style={styles.subtitle}>
          Entrez votre email. Nous vous enverrons un code de vérification.
        </Text>

        {/* Erreur API */}
        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>⚠ {error}</Text>
          </View>
        ) : null}

        {/* Champ identifiant */}
        <View style={styles.field}>
          <Text style={styles.label}> Email</Text>
          <TextInput
            style={[styles.input, fieldError ? styles.inputError : null]}
            value={identifier}
            onChangeText={(v) => { setIdentifier(v); setFieldError(''); }}
            placeholder="email@exemple.com"
            keyboardType="email-address"
            autoCapitalize="none"
            placeholderTextColor={Colors.textMuted}
          />
          {fieldError ? <Text style={styles.fieldError}>{fieldError}</Text> : null}
        </View>

        {/* Bouton envoyer */}
        <TouchableOpacity style={styles.btnPrimary} onPress={handleSendCode} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#000" />
          ) : (
            <Text style={styles.btnPrimaryText}>Envoyer le code →</Text>
          )}
        </TouchableOpacity>

        {/* Info */}
        <View style={styles.infoBox}>
          <Text style={styles.infoIcon}>📧</Text>
          <Text style={styles.infoText}>
            Le code sera envoyé à l'adresse email associée à votre compte. Il expire dans{' '}
            <Text style={styles.infoStrong}>15 minutes</Text>.
          </Text>
        </View>

        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.footer}>
            Je me souviens de mon mot de passe →{' '}
            <Text style={styles.link}>Se connecter</Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  inner: { padding: 24, paddingTop: 0, paddingBottom: 40 },
  headerAccent: {
    height: 14,
    backgroundColor: Colors.primary,
    marginHorizontal: -24,
    marginBottom: 16,
  },
  backBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    marginBottom: 32,
  },
  backIcon: { color: Colors.primary, fontSize: 20, fontWeight: '700' },
  backText: { color: Colors.textSecondary, fontSize: 14, fontWeight: '600' },
  iconCircle: {
    width: 64, height: 64, borderRadius: 20,
    backgroundColor: Colors.primaryLight || Colors.backgroundAlt,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 20,
    borderWidth: 1.5, borderColor: Colors.primary,
  },
  title: {
    color: Colors.text, fontSize: 34, fontWeight: '900',
    marginBottom: 10, lineHeight: 40,
  },
  subtitle: {
    color: Colors.textSecondary, fontSize: 15,
    lineHeight: 22, marginBottom: 28,
  },
  errorBanner: {
    backgroundColor: Colors.dangerLight, borderRadius: 12,
    padding: 14, marginBottom: 16,
  },
  errorBannerText: { color: Colors.danger, fontWeight: '600', fontSize: 13 },
  field: { marginBottom: 20 },
  label: {
    color: Colors.textSecondary, fontSize: 12,
    fontWeight: '600', marginBottom: 8, letterSpacing: 0.5,
  },
  input: {
    backgroundColor: Colors.backgroundAlt,
    borderWidth: 1.5, borderColor: Colors.border,
    borderRadius: 12, padding: 14,
    color: Colors.text, fontSize: 15,
  },
  inputError: { borderColor: Colors.danger },
  fieldError: { color: Colors.danger, fontSize: 11, marginTop: 4 },
  btnPrimary: {
    backgroundColor: Colors.primary, borderRadius: 14,
    padding: 17, alignItems: 'center', marginBottom: 20,
    shadowColor: Colors.primary, shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3, shadowRadius: 12, elevation: 6,
  },
  btnPrimaryText: { color: '#000', fontWeight: '800', fontSize: 16 },
  infoBox: {
    flexDirection: 'row', gap: 10, alignItems: 'flex-start',
    backgroundColor: Colors.backgroundAlt,
    borderRadius: 12, padding: 14, marginBottom: 28,
    borderWidth: 1, borderColor: Colors.border,
  },
  infoIcon: { fontSize: 18 },
  infoText: { flex: 1, color: Colors.textSecondary, fontSize: 13, lineHeight: 19 },
  infoStrong: { color: Colors.text, fontWeight: '700' },
  footer: { color: Colors.textSecondary, fontSize: 13, textAlign: 'center' },
  link: { color: Colors.primary, fontWeight: '800' },
});