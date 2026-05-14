import React, { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform,
  Animated, ScrollView, ActivityIndicator,Modal
} from 'react-native';
import { useRouter } from 'expo-router';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import NetInfo from '@react-native-community/netinfo';



import { prechargerCacheApresLogin } from '@/services/api';



export default function LoginScreen() {
  const router = useRouter();
  const { login, loading, error } = useAuth();

  const insets = useSafeAreaInsets();

  const [telephone, setTelephone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // OTP state (UI only pour l'instant)
  const [mode, setMode] = useState<'password' | 'otp'>('password');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState(['', '', '', '']);
  const otpOpacity = useRef(new Animated.Value(0)).current;
    const [showNoInternetModal, setShowNoInternetModal] = useState(false);
  




  const validate = () => {
    const e: Record<string, string> = {};
    if (!telephone.trim()) e.telephone = 'Numéro requis';
    if (mode === 'password' && !password) e.password = 'Mot de passe requis';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

const handleLogin = async () => {
  if (!validate()) return;

  const state = await NetInfo.fetch();

  if (!state.isConnected) {
    setShowNoInternetModal(true);
    return;
  }

  login({ telephone, password });
};



  const handleOtpChange = (val: string, i: number) => {
    const updated = [...otp];
    updated[i] = val.slice(-1);
    setOtp(updated);
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
              <View style={[styles.headerAccent, { marginTop: insets.top }]} />

      <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">

        <View style={styles.brandRow}>
          <View style={styles.brandIcon}><Text style={{ fontSize: 16 }}>⚡</Text></View>
          <Text style={styles.brandText}>BOOM EXPRESS</Text>
        </View>

        <Text style={styles.title}>Connexion</Text>
        <Text style={styles.subtitle}>Entrez votre numéro de téléphone</Text>

        {/* Erreur API */}
        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>⚠ {error}</Text>
          </View>
        ) : null}

        {/* Téléphone */}
        <View style={styles.field}>
          <Text style={styles.label}>Numéro de téléphone</Text>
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



        {/* MODE: MOT DE PASSE */}
        {mode === 'password' && (
          <View style={styles.field}>
            <Text style={styles.label}>Mot de passe</Text>
            <View style={styles.passwordRow}>
              <TextInput
                style={[styles.passwordInput, errors.password && styles.inputError]}
                value={password}
                onChangeText={(v) => { setPassword(v); setErrors(p => ({ ...p, password: '' })); }}
                placeholder="Votre mot de passe"
                secureTextEntry={!showPassword}
                placeholderTextColor={Colors.textMuted}
              />
              <TouchableOpacity style={styles.eyeBtn} onPress={() => setShowPassword(!showPassword)}>
                <Text style={styles.eyeIcon}>{showPassword ? '🙈' : '👁'}</Text>
              </TouchableOpacity>
            </View>
            {errors.password ? <Text style={styles.fieldError}>{errors.password}</Text> : null}

            <TouchableOpacity style={styles.btnPrimary} onPress={handleLogin} disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#000" />
              ) : (
                <Text style={styles.btnPrimaryText}>Se connecter</Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* Forgot password link */}
        <TouchableOpacity onPress={() => router.push('/forgetpassword')}>
          <Text style={styles.links}>Mot de passe oublié ?</Text>
        </TouchableOpacity>

        {/* Toggle mode */}
        <View style={styles.divider}>
          <View style={styles.divLine} />
           <View style={styles.divLine} />
        </View>
{/* 
        <TouchableOpacity
          style={styles.btnOutline}
          onPress={() => setMode(mode === 'otp' ? 'password' : 'otp')}
        >
          <Text style={styles.btnOutlineText}>
            {mode === 'otp' ? '🔑 Connexion avec mot de passe' : '📱 Recevoir un code OTP'}
          </Text>
        </TouchableOpacity> */}

        <Text style={styles.footer}>
          Pas encore inscrit ?{' '}
          <Text style={styles.link} onPress={() => router.push('/register')}>Créer un compte</Text>
        </Text>
      </ScrollView>
      <Modal
  visible={showNoInternetModal}
  transparent
  animationType="fade"
>
  <View style={styles.modalOverlay}>
    <View style={styles.modalContainer}>
      <Text style={styles.modalEmoji}>📡</Text>

      <Text style={styles.modalTitle}>
        Pas de connexion internet
      </Text>

      <Text style={styles.modalText}>
        Veuillez activer votre connexion internet
        pour accéder à BOOM EXPRESS.
      </Text>

      <TouchableOpacity
        style={styles.modalButton}
        onPress={() => setShowNoInternetModal(false)}
      >
        <Text style={styles.modalButtonText}>Compris</Text>
      </TouchableOpacity>
    </View>
  </View>
</Modal>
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
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 32 },
  brandIcon: {
    width: 32, height: 32, borderRadius: 8,
    backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  brandText: { color: Colors.text, fontWeight: '800', fontSize: 13, letterSpacing: 1.5 },
  title: { color: Colors.text, fontSize: 36, fontWeight: '900', marginBottom: 6 },
  subtitle: { color: Colors.textSecondary, fontSize: 15, marginBottom: 24 },
  errorBanner: {
    backgroundColor: Colors.dangerLight, borderRadius: 12,
    padding: 14, marginBottom: 16,
  },
  modalOverlay: {
  flex: 1,
  backgroundColor: 'rgba(0,0,0,0.65)',
  justifyContent: 'center',
  alignItems: 'center',
  padding: 24,
},

modalContainer: {
  width: '100%',
  backgroundColor: Colors.surface,
  borderRadius: 24,
  padding: 24,
  alignItems: 'center',
  borderWidth: 1,
  borderColor: Colors.border,
},

modalEmoji: {
  fontSize: 54,
  marginBottom: 14,
},

modalTitle: {
  color: Colors.text,
  fontSize: 22,
  fontWeight: '900',
  marginBottom: 10,
  textAlign: 'center',
},

modalText: {
  color: Colors.textSecondary,
  fontSize: 15,
  textAlign: 'center',
  lineHeight: 24,
  marginBottom: 24,
},

modalButton: {
  backgroundColor: Colors.primary,
  paddingVertical: 14,
  paddingHorizontal: 30,
  borderRadius: 14,
  width: '100%',
  alignItems: 'center',
},

modalButtonText: {
  color: '#000',
  fontWeight: '800',
  fontSize: 15,
},
  errorBannerText: { color: Colors.danger, fontWeight: '600', fontSize: 13 },
  field: { marginBottom: 16 },
  label: { color: Colors.textSecondary, fontSize: 12, fontWeight: '600', marginBottom: 8, letterSpacing: 0.5 },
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
  inputError: { borderColor: Colors.danger },
  fieldError: { color: Colors.danger, fontSize: 11, marginTop: 4 },
  passwordRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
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
  btnPrimary: {
    backgroundColor: Colors.primary, borderRadius: 14,
    padding: 17, alignItems: 'center', marginBottom: 0,
    shadowColor: Colors.primary, shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3, shadowRadius: 12, elevation: 6,
  },
  btnPrimaryText: { color: '#000', fontWeight: '800', fontSize: 16 },
  otpBox: {
    backgroundColor: Colors.backgroundAlt,
    borderRadius: 16, padding: 20, marginBottom: 16, marginTop: 12,
  },
  otpTitle: { color: Colors.textSecondary, fontSize: 13, textAlign: 'center', marginBottom: 14, fontWeight: '600' },
  otpRow: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  otpInput: {
    width: 58, height: 66,
    backgroundColor: Colors.surface,
    borderWidth: 1.5, borderColor: Colors.border,
    borderRadius: 12, color: Colors.text,
    fontSize: 26, fontWeight: '800',
  },
  otpFilled: { borderColor: Colors.primary, backgroundColor: Colors.primaryLight },
  resend: { color: Colors.textMuted, fontSize: 13, textAlign: 'center', marginTop: 12 },
  resendLink: { color: Colors.primary, fontWeight: '700' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 20 },
  divLine: { flex: 1, height: 1, backgroundColor: Colors.border },
  divText: { color: Colors.textMuted, fontSize: 13 },
  btnOutline: {
    borderWidth: 1.5, borderColor: Colors.border,
    borderRadius: 14, padding: 15,
    alignItems: 'center', marginBottom: 28,
  },
  btnOutlineText: { color: Colors.text, fontWeight: '700', fontSize: 15 },
  footer: { color: Colors.textSecondary, fontSize: 14, textAlign: 'center' },
  link: { color: Colors.primary, fontWeight: '800' },
  links: { color: Colors.primary, fontWeight: '800', textAlign: 'center' },
});