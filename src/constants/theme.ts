/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

 /**export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
  },
} as const; */

 
 
export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;


export const Colors = {
  background: '#FFFFFF',
  backgroundAlt: '#F7F7F5',
  surface: '#FFFFFF',
  surfaceAlt: '#F2F2EF',
  border: '#E8E8E4',
  primary: '#F5A623',
  primaryDark: '#D4891A',
  primaryLight: '#FEF3DC',
  text: '#111111',
  textSecondary: '#666666',
  textSecondarys: '#f7efe4ff',
  textMuted: '#313131ff',
  success: '#22C55E',
  successLight: '#DCFCE7',
  danger: '#EF4444',
  dangerLight: '#FEE2E2',
  shadow: 'rgba(0,0,0,0.06)',
};

export const Fonts = {
  bold: 'System',
  regular: 'System',
};