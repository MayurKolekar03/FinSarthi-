import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { RootNavigator } from './src/navigation/RootNavigator';
import { seedDatabase } from './src/database/seeder';
import { loadModel } from './src/utils/mlService';
import { requestSMSPermissions } from './src/utils/smsPermissions';
import { Colors, Typography, BorderRadius, ThemeProvider, useTheme } from './src/utils/theme';
import { ShieldCheck, Sparkles } from 'lucide-react-native';
import { LanguageProvider } from './src/context/LanguageContext';

function MainApp() {
  const { isDark } = useTheme();

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <NavigationContainer>
        <RootNavigator />
      </NavigationContainer>
    </>
  );
}

export default function App() {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    async function prepareApp() {
      try {
        await seedDatabase();
        // Warm up edge ONNX model in background
        loadModel().catch((err) => console.log('Edge model initial load:', err));
      } catch (e) {
        console.warn('Database initialization warning:', e);
      } finally {
        setIsReady(true);
      }
    }

    prepareApp();
  }, []);

  useEffect(() => {
    if (isReady) {
      // Request Android SMS permissions on first launch for automatic offline expense tracking
      requestSMSPermissions();
    }
  }, [isReady]);

  if (!isReady) {
    return (
      <View style={styles.splashContainer}>
        <StatusBar style="light" />
        <View style={styles.splashCard}>
          <View style={styles.logoBadge}>
            <Sparkles size={32} color="#00B894" />
          </View>
          <Text style={styles.brandTitle}>FinSarathi.AI</Text>
          <Text style={styles.brandSubtitle}>
            Privacy-First Multilingual Financial Copilot
          </Text>

          <View style={styles.loaderRow}>
            <ActivityIndicator size="small" color="#00B894" />
            <Text style={styles.loadingText}>Mounting Zero-Cloud SQLite Ledger...</Text>
          </View>

          <View style={styles.guardrailRow}>
            <ShieldCheck size={14} color="#00B894" />
            <Text style={styles.guardrailText}>RBI Compliant On-Device Storage</Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <LanguageProvider>
          <MainApp />
        </LanguageProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: '#0D1B2A',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  splashCard: {
    alignItems: 'center',
    backgroundColor: '#1A2E42',
    paddingVertical: 36,
    paddingHorizontal: 28,
    borderRadius: BorderRadius['2xl'],
    width: '100%',
    maxWidth: 360,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 8,
  },
  logoBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#243B53',
    borderWidth: 2,
    borderColor: '#00B894',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  brandTitle: {
    color: '#FFFFFF',
    fontSize: Typography['3xl'],
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  brandSubtitle: {
    color: '#8A9BB0',
    fontSize: Typography.xs,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 6,
  },
  loaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 32,
  },
  loadingText: {
    color: '#CBD5E1',
    fontSize: Typography.xs,
    fontWeight: '600',
  },
  guardrailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 24,
    backgroundColor: 'rgba(0, 184, 148, 0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    borderWidth: 0.8,
    borderColor: 'rgba(0, 184, 148, 0.3)',
  },
  guardrailText: {
    color: '#00B894',
    fontSize: 10,
    fontWeight: '700',
  },
});
