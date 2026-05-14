// app/reset-password.tsx
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform,
  ScrollView, ActivityIndicator,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Colors } from '@/constants/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { passwordResetAPI } from '@/services/api';

export default function ResetPasswordScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { identifier } = useLocalSearchParams<{ identifier: string }>();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState(false);

  // Indicateur de force du mot de passe
  const getStrength = (pwd: string): { level: number; label: string; color: string } => {
    if (!pwd) return { level: 0, label: '', color: Colors.border };
    let score = 0;
    if (pwd.length >= 8) score++;
    if (/[A-Z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;
    const levels: { label: string; color: string }[] = [
      { label: 'Très faible', color: Colors.danger },
      { label: 'Faible', color: '#f97316' },
      { label: 'Moyen', color: '#eab308' },
      { label: 'Fort', color: '#22c55e' },
      { label: 'Très fort', color: '#16a34a' },
    ];
    return { level: score, ...levels[score] };
  };

  const strength = getStrength(newPassword);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!newPassword) e.newPassword = 'Nouveau mot de passe requis';
    else if (newPassword.length < 6) e.newPassword = 'Minimum 6 caractères';
    if (!confirmPassword) e.confirmPassword = 'Confirmation requise';
    else if (newPassword !== confirmPassword) e.confirmPassword = 'Les mots de passe ne correspondent pas';
    setFieldErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleReset = async () => {
    if (!validate()) return;
    setError('');
    setLoading(true);
    try {
      await passwordResetAPI.confirmReset({ identifier, newPassword, confirmPassword });
      setSuccess(true);
    } catch (e: any) {
      setError(e.message || 'Erreur lors de la modification');
    } finally {
      setLoading(false);
    }
  };

  // Écran de succès
  if (success) {
    return (
      <View style={styles.successContainer}>
        <View style={[styles.headerAccent, { marginTop: insets.top }]} />
        <View style={styles.successContent}>
          <View style={styles.successIcon}>
            <Text style={{ fontSize: 40 }}>✅</Text>
          </View>
          <Text style={styles.successTitle}>Mot de passe{'\n'}modifié !</Text>
          <Text style={styles.successSubtitle}>
            Votre mot de passe a été mis à jour avec succès. Vous pouvez maintenant vous connecter.
          </Text>
          <TouchableOpacity
            style={styles.btnPrimary}
            onPress={() => router.replace('/login')}
          >
            <Text style={styles.btnPrimaryText}>Se connecter →</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
        <View style={[styles.headerAccent, { marginTop: insets.top }]} />

        {/* Header */}
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backIcon}>←</Text>
          <Text style={styles.backText}>Retour</Text>
        </TouchableOpacity>

        

        <Text style={styles.title}>Nouveau{'\n'}mot de passe</Text>
        <Text style={styles.subtitle}>
          Choisissez un mot de passe sécurisé pour votre compte.
        </Text>

        {/* Erreur API */}
        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>⚠ {error}</Text>
          </View>
        ) : null}

        {/* Nouveau mot de passe */}
        <View style={styles.field}>
          <Text style={styles.label}>Nouveau mot de passe</Text>
          <View style={styles.passwordRow}>
            <TextInput
              style={[styles.passwordInput, fieldErrors.newPassword && styles.inputError]}
              value={newPassword}
              onChangeText={(v) => { setNewPassword(v); setFieldErrors(p => ({ ...p, newPassword: '' })); }}
              placeholder="Minimum 6 caractères"
              secureTextEntry={!showNew}
              placeholderTextColor={Colors.textMuted}
            />
            <TouchableOpacity style={styles.eyeBtn} onPress={() => setShowNew(!showNew)}>
              <Text style={styles.eyeIcon}>{showNew ? '🙈' : '👁'}</Text>
            </TouchableOpacity>
          </View>
          {fieldErrors.newPassword ? (
            <Text style={styles.fieldError}>{fieldErrors.newPassword}</Text>
          ) : null}

          {/* Barre de force */}
          {newPassword.length > 0 && (
            <View style={styles.strengthContainer}>
              <View style={styles.strengthBars}>
                {[1, 2, 3, 4].map((i) => (
                  <View
                    key={i}
                    style={[
                      styles.strengthBar,
                      { backgroundColor: i <= strength.level ? strength.color : Colors.border },
                    ]}
                  />
                ))}
              </View>
              <Text style={[styles.strengthLabel, { color: strength.color }]}>
                {strength.label}
              </Text>
            </View>
          )}
        </View>

        {/* Confirmation */}
        <View style={styles.field}>
          <Text style={styles.label}>Confirmer le mot de passe</Text>
          <View style={styles.passwordRow}>
            <TextInput
              style={[styles.passwordInput, fieldErrors.confirmPassword && styles.inputError]}
              value={confirmPassword}
              onChangeText={(v) => { setConfirmPassword(v); setFieldErrors(p => ({ ...p, confirmPassword: '' })); }}
              placeholder="Répétez votre mot de passe"
              secureTextEntry={!showConfirm}
              placeholderTextColor={Colors.textMuted}
            />
            <TouchableOpacity style={styles.eyeBtn} onPress={() => setShowConfirm(!showConfirm)}>
              <Text style={styles.eyeIcon}>{showConfirm ? '🙈' : '👁'}</Text>
            </TouchableOpacity>
          </View>
          {fieldErrors.confirmPassword ? (
            <Text style={styles.fieldError}>{fieldErrors.confirmPassword}</Text>
          ) : null}
          {/* Check de correspondance */}
          {confirmPassword.length > 0 && !fieldErrors.confirmPassword && (
            <Text style={styles.matchOk}>
              {newPassword === confirmPassword ? '✓ Les mots de passe correspondent' : ''}
            </Text>
          )}
        </View>

        {/* Bouton confirmer */}
        <TouchableOpacity style={styles.btnPrimary} onPress={handleReset} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#000" />
          ) : (
            <Text style={styles.btnPrimaryText}>Modifier le mot de passe</Text>
          )}
        </TouchableOpacity>

        {/* Règles */}
        <View style={styles.rulesBox}>
          <Text style={styles.rulesTitle}>Conseils pour un bon mot de passe :</Text>
          {[
            '8 caractères minimum',
            'Au moins une majuscule',
            'Au moins un chiffre',
            'Un caractère spécial (!@#$...)',
          ].map((rule, i) => (
            <Text key={i} style={styles.ruleItem}>· {rule}</Text>
          ))}
        </View>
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
    backgroundColor: Colors.backgroundAlt,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 20,
    borderWidth: 1.5, borderColor: Colors.primary,
  },
  title: { color: Colors.text, fontSize: 34, fontWeight: '900', marginBottom: 10, lineHeight: 40 },
  subtitle: { color: Colors.textSecondary, fontSize: 15, lineHeight: 22, marginBottom: 28 },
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
  passwordRow: { flexDirection: 'row', alignItems: 'center' },
  passwordInput: {
    flex: 1, backgroundColor: Colors.backgroundAlt,
    borderWidth: 1.5, borderColor: Colors.border,
    borderTopLeftRadius: 12, borderBottomLeftRadius: 12,
    padding: 14, color: Colors.text, fontSize: 15,
  },
  eyeBtn: {
    backgroundColor: Colors.backgroundAlt,
    borderWidth: 1.5, borderColor: Colors.border,
    borderLeftWidth: 0,
    borderTopRightRadius: 12, borderBottomRightRadius: 12,
    padding: 14,
  },
  eyeIcon: { fontSize: 16 },
  inputError: { borderColor: Colors.danger },
  fieldError: { color: Colors.danger, fontSize: 11, marginTop: 4 },
  matchOk: { color: '#22c55e', fontSize: 11, marginTop: 4, fontWeight: '600' },
  strengthContainer: {
    flexDirection: 'row', alignItems: 'center',
    gap: 8, marginTop: 8,
  },
  strengthBars: { flexDirection: 'row', gap: 4, flex: 1 },
  strengthBar: {
    flex: 1, height: 4, borderRadius: 2,
  },
  strengthLabel: { fontSize: 11, fontWeight: '700', minWidth: 70 },
  btnPrimary: {
    backgroundColor: Colors.primary, borderRadius: 14,
    padding: 17, alignItems: 'center', marginBottom: 20,
    shadowColor: Colors.primary, shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3, shadowRadius: 12, elevation: 6,
  },
  btnPrimaryText: { color: '#000', fontWeight: '800', fontSize: 16 },
  rulesBox: {
    backgroundColor: Colors.backgroundAlt,
    borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: Colors.border,
  },
  rulesTitle: { color: Colors.textSecondary, fontSize: 12, fontWeight: '700', marginBottom: 8 },
  ruleItem: { color: Colors.textMuted, fontSize: 12, lineHeight: 20 },
  // Écran succès
  successContainer: { flex: 1, backgroundColor: Colors.background },
  successContent: {
    flex: 1, padding: 24, justifyContent: 'center', alignItems: 'center',
  },
  successIcon: {
    width: 80, height: 80, borderRadius: 24,
    backgroundColor: '#1a3a1a',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 24,
    borderWidth: 1.5, borderColor: '#2d6a2d',
  },
  successTitle: {
    color: Colors.text, fontSize: 34, fontWeight: '900',
    textAlign: 'center', marginBottom: 12, lineHeight: 40,
  },
  successSubtitle: {
    color: Colors.textSecondary, fontSize: 15,
    textAlign: 'center', lineHeight: 22,
    marginBottom: 36, paddingHorizontal: 20,
  },
});