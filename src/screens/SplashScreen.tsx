import React, { useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, Animated, Dimensions,Image
} from 'react-native';
import { Color, useRouter } from 'expo-router';
import { Colors } from '@/constants/theme';
import { storage, authAPI } from '@/services/api'; // ✅ import ici

const { width } = Dimensions.get('window');

export default function SplashScreen() {
  // ✅ useRouter au niveau du composant, PAS dans useEffect
  const router = useRouter();

  const logoScale = useRef(new Animated.Value(0.5)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const dot1 = useRef(new Animated.Value(0.3)).current;
  const dot2 = useRef(new Animated.Value(0.3)).current;
  const dot3 = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    // ── Animations ──────────────────────────────────────────
    Animated.parallel([
      Animated.spring(logoScale, {
        toValue: 1, tension: 50, friction: 7, useNativeDriver: true,
      }),
      Animated.timing(logoOpacity, {
        toValue: 1, duration: 600, useNativeDriver: true,
      }),
    ]).start();

    setTimeout(() => {
      Animated.timing(textOpacity, {
        toValue: 1, duration: 500, useNativeDriver: true,
      }).start();
    }, 400);

    const animateDots = () => {
      Animated.sequence([
        Animated.timing(dot1, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.timing(dot2, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.timing(dot3, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.delay(200),
        Animated.parallel([
          Animated.timing(dot1, { toValue: 0.3, duration: 200, useNativeDriver: true }),
          Animated.timing(dot2, { toValue: 0.3, duration: 200, useNativeDriver: true }),
          Animated.timing(dot3, { toValue: 0.3, duration: 200, useNativeDriver: true }),
        ]),
      ]).start(() => animateDots());
    };
    animateDots();

    // ── Vérification token ───────────────────────────────────
    // ✅ router est déclaré au niveau du composant, utilisable ici
    const checkAuthEtNaviguer = async () => {
      await new Promise(res => setTimeout(res, 2000));

      try {
        const token = await storage.getToken();

        if (!token) {
          router.replace('/login');
          return;
        }

        await authAPI.getUser();
        router.replace('/(tabs)/home');
      } catch {
        await storage.clear();
        router.replace('/login');
      }
    };

    checkAuthEtNaviguer();
  }, []); // ✅ pas de dépendances — router est stable

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.logoWrapper, {
        transform: [{ scale: logoScale }],
        opacity: logoOpacity,
      }]}>
        <View style={styles.logoBox}>
                <Image source={require('@/assets/images/tabIcons/splash.png')} style={styles.expressImage} resizeMode="contain" />
        </View>

      </Animated.View>

      <Animated.View style={{ opacity: textOpacity }}>
        <Text style={styles.boom}>BOOM</Text>
        <Text style={styles.express}>EXPRESS</Text>

        <Text style={styles.tagline}>LIVRAISON RAPIDE · Saint-Louis</Text>
      </Animated.View>

      <View style={styles.dotsContainer}>
        <Animated.View style={[styles.dot, { opacity: dot1 }]} />
        <Animated.View style={[styles.dot, { opacity: dot2 }]} />
        <Animated.View style={[styles.dot, { opacity: dot3 }]} />
      </View>
      <Text style={styles.loading}>Chargement...</Text>

      <Text style={styles.version}>v1.0 · Dakar, Sénégal</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoWrapper: { marginBottom: 24 },
  logoBox: {
    width: 80, height: 80,
    backgroundColor: Colors.textSecondarys,
    borderRadius: 20,
    alignItems: 'center', justifyContent: 'center',
  },
  bolt: { fontSize: 40 },
  boom: {
    color: Colors.text, fontSize: 40, fontWeight: '900',
    textAlign: 'center', letterSpacing: 4,
  },
  express: {
    color: Colors.primary, fontSize: 40, fontWeight: '900',
    textAlign: 'center', letterSpacing: 6,
  },
  tagline: {
    color: Colors.textSecondary, fontSize: 12,
    letterSpacing: 2, textAlign: 'center', marginTop: 8,
  },
  dotsContainer: { flexDirection: 'row', gap: 8, marginTop: 32 },
  dot: {
    width: 10, height: 10, borderRadius: 5,
    backgroundColor: Colors.primary,
  },
  loading: { color: Colors.textMuted, fontSize: 13, marginTop: 8 },
  version: {
    color: Colors.textMuted, fontSize: 11,
    position: 'absolute', bottom: 40,
  },

  expressImage: {
    width: 200,
    height: 100,
    marginTop: 16,
  },
});