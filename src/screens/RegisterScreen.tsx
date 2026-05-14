import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ScrollView, ActivityIndicator,Modal
} from 'react-native';
import { useRouter } from 'expo-router';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';
import NetInfo from '@react-native-community/netinfo';


export default function RegisterScreen() {
  const router = useRouter();
  const { register, loading, error } = useAuth();

  const [prenom, setPrenom] = useState('');
  const [nom, setNom] = useState('');
  const [telephone, setTelephone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showNoInternetModal, setShowNoInternetModal] = useState(false);

  // Validation locale
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = () => {
    const e: Record<string, string> = {};
    if (!prenom.trim()) e.prenom = 'Prénom requis';
    if (!nom.trim()) e.nom = 'Nom requis';
    if (!telephone.trim()) e.telephone = 'Téléphone requis';
    if (telephone.length < 9) e.telephone = 'Numéro invalide';
    if (!password) e.password = 'Mot de passe requis';
    if (password.length < 6) e.password = 'Minimum 6 caractères';
    if (password !== confirmPassword) e.confirmPassword = 'Les mots de passe ne correspondent pas';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

 const handleSubmit = async () => {
  if (!validate()) return;

  const state = await NetInfo.fetch();

  if (!state.isConnected) {
    setShowNoInternetModal(true);
    return;
  }

  register({ prenom, nom, telephone, password });
};
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
      <View style={styles.headerAccent} />

      <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
        <Text style={styles.backText}>← Retour</Text>
      </TouchableOpacity>

      <View style={styles.brandRow}>
        <View style={styles.brandIcon}><Text style={{ fontSize: 16 }}>⚡</Text></View>
        <Text style={styles.brandText}>BOOM EXPRESS</Text>
      </View>

      <Text style={styles.title}>Créer un{'\n'}compte</Text>
      <Text style={styles.subtitle}>Rejoignez notre réseau de livreurs</Text>

      {/* Erreur globale API */}
      {error ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>⚠ {error}</Text>
        </View>
      ) : null}

      {/* Prénom / Nom */}
      <View style={styles.row}>
        <View style={[styles.field, { flex: 1 }]}>
          <Text style={styles.label}>Prénom *</Text>
          <TextInput
            style={[styles.input, errors.prenom && styles.inputError]}
            value={prenom}
            onChangeText={(v) => { setPrenom(v); setErrors(p => ({ ...p, prenom: '' })); }}
            placeholder="Mamadou"
            placeholderTextColor={Colors.textMuted}
          />
          {errors.prenom ? <Text style={styles.fieldError}>{errors.prenom}</Text> : null}
        </View>
        <View style={[styles.field, { flex: 1 }]}>
          <Text style={styles.label}>Nom *</Text>
          <TextInput
            style={[styles.input, errors.nom && styles.inputError]}
            value={nom}
            onChangeText={(v) => { setNom(v); setErrors(p => ({ ...p, nom: '' })); }}
            placeholder="Diallo"
            placeholderTextColor={Colors.textMuted}
          />
          {errors.nom ? <Text style={styles.fieldError}>{errors.nom}</Text> : null}
        </View>
      </View>

      {/* Téléphone */}
      <View style={styles.field}>
        <Text style={styles.label}>Téléphone *</Text>
        <View style={styles.phoneRow}>
          <View style={styles.phoneFlag}>
            <Text style={{ fontSize: 18 }}>🇸🇳</Text>
            <Text style={styles.phonePrefix}>+221</Text>
          </View>
          <TextInput
            style={[styles.phoneInput, errors.telephone && styles.inputError]}
            value={telephone}
            onChangeText={(v) => { setTelephone(v); setErrors(p => ({ ...p, telephone: '' })); }}
            placeholder="77 000 00 00"
            keyboardType="phone-pad"
            placeholderTextColor={Colors.textMuted}
          />
        </View>
        {errors.telephone ? <Text style={styles.fieldError}>{errors.telephone}</Text> : null}
      </View>

      {/* Mot de passe */}
      <View style={styles.field}>
        <Text style={styles.label}>Mot de passe *</Text>
        <View style={styles.passwordRow}>
          <TextInput
            style={[styles.passwordInput, errors.password && styles.inputError]}
            value={password}
            onChangeText={(v) => { setPassword(v); setErrors(p => ({ ...p, password: '' })); }}
            placeholder="Min. 6 caractères"
            secureTextEntry={!showPassword}
            placeholderTextColor={Colors.textMuted}
          />
          <TouchableOpacity style={styles.eyeBtn} onPress={() => setShowPassword(!showPassword)}>
            <Text style={styles.eyeIcon}>{showPassword ? '🙈' : '👁'}</Text>
          </TouchableOpacity>
        </View>
        {errors.password ? <Text style={styles.fieldError}>{errors.password}</Text> : null}

        {/* Strength indicator */}
        {password.length > 0 && (
          <View style={styles.strengthRow}>
            {[1, 2, 3].map(i => (
              <View key={i} style={[
                styles.strengthBar,
                password.length >= i * 3 && styles.strengthBarActive,
                password.length >= 9 && styles.strengthBarStrong,
              ]} />
            ))}
            <Text style={styles.strengthLabel}>
              {password.length < 4 ? 'Faible' : password.length < 8 ? 'Moyen' : 'Fort'}
            </Text>
          </View>
        )}
      </View>

      {/* Confirm */}
      <View style={styles.field}>
        <Text style={styles.label}>Confirmer le mot de passe *</Text>
        <TextInput
          style={[styles.input, errors.confirmPassword && styles.inputError]}
          value={confirmPassword}
          onChangeText={(v) => { setConfirmPassword(v); setErrors(p => ({ ...p, confirmPassword: '' })); }}
          placeholder="Répétez le mot de passe"
          secureTextEntry={!showPassword}
          placeholderTextColor={Colors.textMuted}
        />
        {errors.confirmPassword ? <Text style={styles.fieldError}>{errors.confirmPassword}</Text> : null}
      </View>

      {/* Submit */}
      <TouchableOpacity
        style={[styles.btnPrimary, loading && styles.btnDisabled]}
        onPress={handleSubmit}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#000" />
        ) : (
          <Text style={styles.btnPrimaryText}>Créer mon compte</Text>
        )}
      </TouchableOpacity>

      <Text style={styles.footer}>
        Déjà inscrit ?{' '}
        <Text style={styles.link} onPress={() => router.back()}>Se connecter</Text>
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  inner: { padding: 24, paddingTop: 0, paddingBottom: 48 },
  headerAccent: { height:14, backgroundColor: Colors.primary, marginHorizontal: -24, marginBottom: 20 },
  backBtn: { marginBottom: 20 },
  backText: { color: Colors.textSecondary, fontWeight: '600', fontSize: 14 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 24 },
  brandIcon: {
    width: 32, height: 32, borderRadius: 8,
    backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  brandText: { color: Colors.text, fontWeight: '800', fontSize: 13, letterSpacing: 1.5 },
  title: { color: Colors.text, fontSize: 36, fontWeight: '900', lineHeight: 42, marginBottom: 6 },
  subtitle: { color: Colors.textSecondary, fontSize: 15, marginBottom: 20 },
  errorBanner: {
    backgroundColor: Colors.dangerLight, borderRadius: 12,
    padding: 14, marginBottom: 16,
  },
  errorBannerText: { color: Colors.danger, fontWeight: '600', fontSize: 13 },
  row: { flexDirection: 'row', gap: 12 },
  field: { marginBottom: 16 },
  label: { color: Colors.textSecondary, fontSize: 12, fontWeight: '600', marginBottom: 8, letterSpacing: 0.5 },
  input: {
    backgroundColor: Colors.backgroundAlt,
    borderWidth: 1.5, borderColor: Colors.border,
    borderRadius: 12, padding: 13,
    color: Colors.text, fontSize: 15,
  },
  inputError: { borderColor: Colors.danger },
  fieldError: { color: Colors.danger, fontSize: 11, marginTop: 4 },
  phoneRow: { flexDirection: 'row', gap: 8 },
  phoneFlag: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: Colors.backgroundAlt,
    borderWidth: 1.5, borderColor: Colors.border,
    borderRadius: 12, paddingHorizontal: 12,
  },
  phonePrefix: { color: Colors.text, fontWeight: '600', fontSize: 14 },
  phoneInput: {
    flex: 1, backgroundColor: Colors.backgroundAlt,
    borderWidth: 1.5, borderColor: Colors.border,
    borderRadius: 12, padding: 13,
    color: Colors.text, fontSize: 15,
  },
  passwordRow: { flexDirection: 'row', alignItems: 'center' },
  passwordInput: {
    flex: 1, backgroundColor: Colors.backgroundAlt,
    borderWidth: 1.5, borderColor: Colors.border,
    borderTopLeftRadius: 12, borderBottomLeftRadius: 12,
    padding: 13, color: Colors.text, fontSize: 15,
  },
  eyeBtn: {
    backgroundColor: Colors.backgroundAlt,
    borderWidth: 1.5, borderColor: Colors.border,
    borderLeftWidth: 0,
    borderTopRightRadius: 12, borderBottomRightRadius: 12,
    padding: 13,
  },
  eyeIcon: { fontSize: 16 },
  strengthRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  strengthBar: {
    flex: 1, height: 3, borderRadius: 2, backgroundColor: Colors.border,
  },
  strengthBarActive: { backgroundColor: Colors.primary },
  strengthBarStrong: { backgroundColor: Colors.success },
  strengthLabel: { color: Colors.textMuted, fontSize: 11, width: 40 },
  btnPrimary: {
    backgroundColor: Colors.primary, borderRadius: 14,
    padding: 17, alignItems: 'center', marginBottom: 16,
    shadowColor: Colors.primary, shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3, shadowRadius: 12, elevation: 6,
  },
  btnDisabled: { opacity: 0.6 },
  btnPrimaryText: { color: '#000', fontWeight: '800', fontSize: 16 },
  footer: { color: Colors.textSecondary, fontSize: 14, textAlign: 'center' },
  link: { color: Colors.primary, fontWeight: '800' },
});