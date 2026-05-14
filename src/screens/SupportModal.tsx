import React, { useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Modal, Animated, Linking, Pressable,
} from 'react-native';
import { Colors } from '@/constants/theme';

interface Props {
  visible: boolean;
  onClose: () => void;
}

const CONTACTS = [
  {
    icon: '📧',
    label: 'Email',
    value: 'boomExpress@gmail.com',
    onPress: () => Linking.openURL('mailto:boomExpress@gmail.com'),
  },
  {
    icon: '📞',
    label: 'Téléphone',
    value: '+221 XX XXX XX XX',
    onPress: () => Linking.openURL('tel:+221XXXXXXXX'),
  },
  {
    icon: '💬',
    label: 'WhatsApp',
    value: 'Discuter maintenant',
    onPress: () => Linking.openURL('https://wa.me/221XXXXXXXX'),
  },
];

export default function SupportModal({ visible, onClose }: Props) {
  const translateY = useRef(new Animated.Value(300)).current;
  const opacity    = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: true,
          damping: 18,
          stiffness: 180,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: 300,
          duration: 220,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      {/* Backdrop */}
      <Animated.View style={[styles.backdrop, { opacity }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>

      {/* Sheet */}
      <Animated.View style={[styles.sheet, { transform: [{ translateY }] }]}>
        {/* Poignée */}
        <View style={styles.handle} />

        {/* Icône + titre */}
        <View style={styles.iconWrapper}>
          <Text style={styles.iconEmoji}>🎧</Text>
        </View>
        <Text style={styles.title}>Support & Aide</Text>
        <Text style={styles.subtitle}>
          Notre équipe est disponible{'\n'}du lundi au samedi · 8h – 20h
        </Text>

        {/* Contacts */}
        <View style={styles.contactsCard}>
          {CONTACTS.map((c, i) => (
            <TouchableOpacity
              key={i}
              style={[
                styles.contactRow,
                i < CONTACTS.length - 1 && styles.contactBorder,
              ]}
              onPress={c.onPress}
              activeOpacity={0.7}
            >
              <View style={styles.contactLeft}>
                <Text style={styles.contactIcon}>{c.icon}</Text>
                <View>
                  <Text style={styles.contactLabel}>{c.label}</Text>
                  <Text style={styles.contactValue}>{c.value}</Text>
                </View>
              </View>
              <Text style={styles.contactArrow}>›</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Fermer */}
        <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
          <Text style={styles.closeBtnText}>Fermer</Text>
        </TouchableOpacity>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  sheet: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingBottom: 36,
    paddingTop: 12,
    alignItems: 'center',
  },
  handle: {
    width: 40, height: 4, borderRadius: 2,
    backgroundColor: Colors.border,
    marginBottom: 20,
  },
  iconWrapper: {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: Colors.primary + '20',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 12,
  },
  iconEmoji: { fontSize: 30 },
  title: {
    color: Colors.text, fontSize: 20,
    fontWeight: '900', marginBottom: 6,
  },
  subtitle: {
    color: Colors.textSecondary, fontSize: 13,
    textAlign: 'center', lineHeight: 19,
    marginBottom: 24,
  },
  contactsCard: {
    width: '100%',
    backgroundColor: Colors.background,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 20,
  },
  contactRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14, paddingHorizontal: 16,
  },
  contactBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  contactLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  contactIcon: { fontSize: 22 },
  contactLabel: {
    color: Colors.textSecondary, fontSize: 11,
    fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6,
  },
  contactValue: {
    color: Colors.text, fontSize: 14,
    fontWeight: '600', marginTop: 2,
  },
  contactArrow: { color: Colors.primary, fontSize: 22, fontWeight: '700' },
  closeBtn: {
    width: '100%', backgroundColor: Colors.primary,
    borderRadius: 14, padding: 15, alignItems: 'center',
  },
  closeBtnText: { color: '#000', fontWeight: '900', fontSize: 15 },
});