import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import React from 'react';
import { useColorScheme } from 'react-native';
import { Stack } from 'expo-router';

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="splash" />
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="forgetpassword" />
        <Stack.Screen name="passwordverifie" />
        <Stack.Screen name="createnewpassword" />
 
         <Stack.Screen name="maps" />

        <Stack.Screen name="editprofile" />

        <Stack.Screen name="mapsweb" />

        <Stack.Screen name="(tabs)" />
        
      </Stack>
    </ThemeProvider>
  );
}