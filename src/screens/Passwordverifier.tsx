// app/verify-reset-code.tsx
import React, { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform,
  ScrollView, ActivityIndicator,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Colors } from '@/constants/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { passwordResetAPI } from '@/services/api';

export default function VerifyResetCodeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { identifier } = useLocalSearchParams<{ identifier: string }>();

  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resendLoading, setResendLoading] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);

  const inputs = useRef<(TextInput | null)[]>([]);

  const handleChange = (val: string, index: number) => {
    // N'accepte qu'un chiffre
    const digit = val.replace(/[^0-9]/g, '').slice(-1);
    const updated = [...code];
    updated[index] = digit;
    setCode(updated);
    setError('');

    // Focus automatique sur la case suivante
    if (digit && index < 5) {
      inputs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    // Retour arrière : vide la case et va à la précédente
    if (e.nativeEvent.key === 'Backspace' && !code[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  };

  const getFullCode = () => code.join('');

  const handleVerify = async () => {
    const fullCode = getFullCode();
    if (fullCode.length < 6) {
      setError('Veuillez entrer les 6 chiffres du code');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await passwordResetAPI.verifyCode({ identifier, code: fullCode });
      // Code vérifié → page create new password avec identifier en param
      router.push({ pathname: '/createnewpassword', params: { identifier } });
    } catch (e: any) {
      setError(e.message || 'Code invalide ou expiré');
      // Vider les cases en cas d'erreur
      setCode(['', '', '', '', '', '']);
      inputs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setResendLoading(true);
    setResendSuccess(false);
    setError('');
    try {
      await passwordResetAPI.requestCode({ identifier });
      setResendSuccess(true);
      setCode(['', '', '', '', '', '']);
      inputs.current[0]?.focus();
    } catch (e: any) {
      setError(e.message || 'Erreur lors du renvoi');
    } finally {
      setResendLoading(false);
    }
  };

  // Masque partiellement l'identifiant pour l'affichage
  const maskIdentifier = (id: string) => {
    if (id.includes('@')) {
      const [user, domain] = id.split('@');
      return `${user.slice(0, 2)}***@${domain}`;
    }
    return `${id.slice(0, 2)}*** ***${id.slice(-2)}`;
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
          <Text style={{ fontSize: 28 }}>📬</Text>
        </View>

        <Text style={styles.title}>Vérification</Text>
        <Text style={styles.subtitle}>
          Entrez le code à 6 chiffres envoyé à{'\n'}
          <Text style={styles.identifierText}>{maskIdentifier(identifier)}</Text>
        </Text>

        {/* Erreur */}
        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>⚠ {error}</Text>
          </View>
        ) : null}

        {/* Succès renvoi */}
        {resendSuccess ? (
          <View style={styles.successBanner}>
            <Text style={styles.successBannerText}>✓ Nouveau code envoyé</Text>
          </View>
        ) : null}

        {/* Inputs OTP 6 chiffres */}
        <View style={styles.otpContainer}>
          {code.map((digit, i) => (
            <TextInput
              key={i}
              ref={(ref) => { inputs.current[i] = ref; }}
              style={[styles.otpInput, digit ? styles.otpFilled : null, error ? styles.otpError : null]}
              value={digit}
              onChangeText={(val) => handleChange(val, i)}
              onKeyPress={(e) => handleKeyPress(e, i)}
              keyboardType="number-pad"
              maxLength={1}
              textAlign="center"
              selectTextOnFocus
            />
          ))}
        </View>

        {/* Séparateur visuel entre les 2 groupes de 3 */}
        <Text style={styles.otpHint}>
          {getFullCode().length}/6 chiffres saisis
        </Text>

        {/* Bouton vérifier */}
        <TouchableOpacity
          style={[styles.btnPrimary, getFullCode().length < 6 && styles.btnDisabled]}
          onPress={handleVerify}
          disabled={loading || getFullCode().length < 6}
        >
          {loading ? (
            <ActivityIndicator color="#000" />
          ) : (
            <Text style={styles.btnPrimaryText}>Vérifier le code →</Text>
          )}
        </TouchableOpacity>

        {/* Renvoi du code */}
        <View style={styles.resendRow}>
          <Text style={styles.resendText}>Vous n'avez pas reçu le code ? </Text>
          <TouchableOpacity onPress={handleResend} disabled={resendLoading}>
            {resendLoading ? (
              <ActivityIndicator size="small" color={Colors.primary} />
            ) : (
              <Text style={styles.resendLink}>Renvoyer</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Info expiration */}
        <View style={styles.infoBox}>
          <Text style={styles.infoIcon}>⏱</Text>
          <Text style={styles.infoText}>
            Le code expire dans <Text style={styles.infoStrong}>15 minutes</Text>. Vérifiez vos spams si vous ne le trouvez pas.
          </Text>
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
  title: { color: Colors.text, fontSize: 34, fontWeight: '900', marginBottom: 10 },
  subtitle: { color: Colors.textSecondary, fontSize: 15, lineHeight: 22, marginBottom: 28 },
  identifierText: { color: Colors.text, fontWeight: '700' },
  errorBanner: {
    backgroundColor: Colors.dangerLight, borderRadius: 12,
    padding: 14, marginBottom: 16,
  },
  errorBannerText: { color: Colors.danger, fontWeight: '600', fontSize: 13 },
  successBanner: {
    backgroundColor: '#1a3a1a', borderRadius: 12,
    padding: 14, marginBottom: 16,
    borderWidth: 1, borderColor: '#2d6a2d',
  },
  successBannerText: { color: '#4ade80', fontWeight: '600', fontSize: 13 },
  otpContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 12,
  },
  otpInput: {
    width: 48, height: 58,
    backgroundColor: Colors.backgroundAlt,
    borderWidth: 1.5, borderColor: Colors.border,
    borderRadius: 12,
    color: Colors.text,
    fontSize: 24, fontWeight: '800',
    textAlign: 'center',

  },
  otpFilled: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight || Colors.backgroundAlt,
  },
  otpError: { borderColor: Colors.danger },
  otpHint: {
    color: Colors.textMuted, fontSize: 12,
    textAlign: 'center', marginBottom: 24,
  },
  btnPrimary: {
    backgroundColor: Colors.primary, borderRadius: 14,
    padding: 17, alignItems: 'center', marginBottom: 20,
    shadowColor: Colors.primary, shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3, shadowRadius: 12, elevation: 6,
  },
  btnDisabled: { opacity: 0.4 },
  btnPrimaryText: { color: '#000', fontWeight: '800', fontSize: 16 },
  resendRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', marginBottom: 24, gap: 4,
  },
  resendText: { color: Colors.textSecondary, fontSize: 13 },
  resendLink: { color: Colors.primary, fontWeight: '700', fontSize: 13 },
  infoBox: {
    flexDirection: 'row', gap: 10, alignItems: 'flex-start',
    backgroundColor: Colors.backgroundAlt,
    borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: Colors.border,
  },
  infoIcon: { fontSize: 16 },
  infoText: { flex: 1, color: Colors.textSecondary, fontSize: 13, lineHeight: 19 },
  infoStrong: { color: Colors.text, fontWeight: '700' },
});