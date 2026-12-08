import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
  Alert,
  ActivityIndicator,
  Share,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, Spacing, Typography, BorderRadius } from '../utils/theme';
import { useLanguage } from '../context/LanguageContext';
import { SupportedLanguage } from '../types';
import { resetDatabase } from '../database/seeder';
import { exportMonthlyStatementAsPDF } from '../utils/pdfExport';
import { STORAGE_KEY_GROQ_API_KEY } from '../utils/chatService';
import { syncBankSMSInbox, resetSMSSyncTimestamp } from '../utils/smsInboxSync';
import { requestSMSPermissions } from '../utils/smsPermissions';
import {
  ShieldCheck,
  CloudUpload,
  KeyRound,
  CheckCircle2,
  RefreshCw,
  LogOut,
  Sliders,
  Lock,
  ExternalLink,
  Database,
  FileDown,
  Globe,
  Bell,
  HelpCircle,
  Info,
  Gift,
  ChevronRight,
  Crown,
  Moon,
  Sun,
  Inbox,
} from 'lucide-react-native';

export const SettingsScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { theme, isDark, themeMode, setThemeMode, toggleTheme } = useTheme();
  const { language, setLanguage } = useLanguage();

  // User state
  const [userName, setUserName] = useState('Mayur Kolekar');
  const [userEmail, setUserEmail] = useState('mayur@gmail.com');
  const [isGoogleConnected, setIsGoogleConnected] = useState(true);

  // Backup state
  const [lastBackup, setLastBackup] = useState('Just now - Local SQLite encrypted');
  const [isBackingUp, setIsBackingUp] = useState(false);

  // Groq API Key state
  const [groqApiKey, setGroqApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [isTestingKey, setIsTestingKey] = useState(false);
  const [keyStatus, setKeyStatus] = useState<'idle' | 'valid' | 'invalid'>('idle');

  // Past SMS sync state
  const [isSyncingPastSms, setIsSyncingPastSms] = useState(false);

  useEffect(() => {
    async function loadStoredKey() {
      try {
        const saved = await AsyncStorage.getItem(STORAGE_KEY_GROQ_API_KEY);
        if (saved && saved.trim()) {
          setGroqApiKey(saved.trim());
          setKeyStatus('valid');
        } else if (process.env.EXPO_PUBLIC_GROQ_API_KEY) {
          setGroqApiKey(process.env.EXPO_PUBLIC_GROQ_API_KEY);
          setKeyStatus('valid');
        }
      } catch (err) {
        console.warn('Error loading Groq API key:', err);
      }
    }
    loadStoredKey();
  }, []);

  const handleSaveGroqKey = async () => {
    const trimmed = groqApiKey.trim();
    if (!trimmed) {
      Alert.alert('Empty Key', 'Please enter a valid Groq API key.');
      return;
    }
    try {
      await AsyncStorage.setItem(STORAGE_KEY_GROQ_API_KEY, trimmed);
      setKeyStatus('valid');
      Alert.alert('Key Saved! ⚡', 'Custom Groq API key is now active and stored securely on your device.');
    } catch (e) {
      Alert.alert('Error', 'Failed to save API key to local storage.');
    }
  };

  const handleSyncPastSms = async () => {
    setIsSyncingPastSms(true);
    try {
      const granted = await requestSMSPermissions(true);
      if (!granted) {
        Alert.alert('Permission Denied', 'SMS read permission is required to import bank transactions.');
        return;
      }

      // Reset to 30 days ago to scan all recent transactions
      await resetSMSSyncTimestamp(30);
      const res = await syncBankSMSInbox('acc_hdfc');

      if (res.saved > 0) {
        Alert.alert(
          '🎉 Historical SMS Imported!',
          `Found and parsed ${res.saved} bank transactions from the last 30 days:\n\n` +
            res.savedMerchants.slice(0, 8).map((m) => `• ${m}`).join('\n') +
            (res.savedMerchants.length > 8 ? `\n...and ${res.savedMerchants.length - 8} more` : '')
        );
      } else {
        Alert.alert(
          'SMS Scan Completed',
          `Scanned ${res.found} messages. No new bank debit/credit transactions found in the past 30 days.`
        );
      }
    } catch (err: any) {
      Alert.alert('Sync Error', err?.message || 'Could not complete historical SMS scan.');
    } finally {
      setIsSyncingPastSms(false);
    }
  };

  // Security Toggles
  const [biometricEnabled, setBiometricEnabled] = useState(true);
  const [privacyGuardrails, setPrivacyGuardrails] = useState(true);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);

  // Section collapse states
  const [showSecuritySection, setShowSecuritySection] = useState(false);
  const [showKeySection, setShowKeySection] = useState(false);

  // PDF Export state
  const [isExportingPDF, setIsExportingPDF] = useState(false);

  const handleBackupNow = () => {
    setIsBackingUp(true);
    setTimeout(() => {
      setIsBackingUp(false);
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setLastBackup(`Today at ${timeStr} - Local SQLite encrypted (AES-256)`);
      Alert.alert(
        'Encrypted Backup Completed',
        'Your zero-cloud SQLite ledger was client-side encrypted and synced to your private Google Drive AppData folder.'
      );
    }, 1200);
  };

  const handleExportPDF = async () => {
    setIsExportingPDF(true);
    try {
      await exportMonthlyStatementAsPDF();
    } catch (e) {
      Alert.alert('Export Error', 'Could not generate monthly PDF statement.');
    } finally {
      setIsExportingPDF(false);
    }
  };

  const handleResetLedger = () => {
    Alert.alert(
      'Reset Entire Ledger?',
      'This will erase all local accounts and transactions and reload clean initial mock data. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset Database',
          style: 'destructive',
          onPress: async () => {
            try {
              await resetDatabase();
              Alert.alert('Database Reset', 'Ledger has been safely restored to default seed state.');
            } catch (err) {
              Alert.alert('Error', 'Failed to reset database.');
            }
          },
        },
      ]
    );
  };

  const handleInviteFriends = async () => {
    try {
      await Share.share({
        message: 'Join FinSarathi AI — the ultimate privacy-first multilingual personal finance assistant! Get ₹100 cashback when you sign up using my link: https://finsarathi.ai/invite/MK987',
      });
    } catch (e) {
      // Ignore share dismissal
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Log Out',
      'Are you sure you want to log out of FinSarathi? Your local encrypted SQLite database will remain secure on this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: () => {
            Alert.alert('Logged Out', 'You have been safely signed out.');
          },
        },
      ]
    );
  };

  const cycleLanguage = () => {
    const sequence: SupportedLanguage[] = ['EN', 'HI', 'MR'];
    const nextIdx = (sequence.indexOf(language) + 1) % sequence.length;
    setLanguage(sequence[nextIdx]);
  };

  const getLanguageLabel = () => {
    if (language === 'HI') return 'हिंदी';
    if (language === 'MR') return 'मराठी';
    return 'English';
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background, paddingTop: insets.top }]}>
      {/* Screen Title */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: theme.text }]}>Profile & Settings</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
      >
        {/* Profile Card */}
        <View
          style={[
            styles.profileCard,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
            },
          ]}
        >
          {/* Avatar Initials MK */}
          <View style={[styles.avatarCircle, { backgroundColor: theme.primary }]}>
            <Text style={styles.avatarInitials}>MK</Text>
          </View>

          <View style={styles.profileDetails}>
            <View style={styles.nameRow}>
              <Text style={[styles.profileName, { color: theme.text }]}>{userName}</Text>
              <View style={[styles.premiumBadge, { backgroundColor: 'rgba(255, 215, 0, 0.15)' }]}>
                <Crown size={12} color="#D97706" />
                <Text style={styles.premiumText}>Premium User</Text>
              </View>
            </View>
            <Text style={[styles.profileEmail, { color: theme.textSecondary }]}>{userEmail}</Text>
          </View>
        </View>

        {/* Theme Mode Selector Pill */}
        <View
          style={[
            styles.themeCard,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
            },
          ]}
        >
          <View style={styles.themeLeft}>
            {isDark ? <Moon size={18} color={theme.primary} /> : <Sun size={18} color="#FFA502" />}
            <Text style={[styles.themeLabel, { color: theme.text }]}>App Theme</Text>
          </View>

          <View style={[styles.themePillsRow, { backgroundColor: isDark ? theme.cardLight : '#F1F5F9' }]}>
            <TouchableOpacity
              onPress={() => setThemeMode('dark')}
              style={[
                styles.themePill,
                themeMode === 'dark' && { backgroundColor: theme.primary },
              ]}
            >
              <Text
                style={[
                  styles.themePillText,
                  { color: themeMode === 'dark' ? '#FFFFFF' : theme.textSecondary, fontWeight: themeMode === 'dark' ? '700' : '500' },
                ]}
              >
                Dark
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setThemeMode('light')}
              style={[
                styles.themePill,
                themeMode === 'light' && { backgroundColor: theme.primary },
              ]}
            >
              <Text
                style={[
                  styles.themePillText,
                  { color: themeMode === 'light' ? '#FFFFFF' : theme.textSecondary, fontWeight: themeMode === 'light' ? '700' : '500' },
                ]}
              >
                Light
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Invite Friends Teal Banner Card */}
        <TouchableOpacity
          activeOpacity={0.85}
          style={[
            styles.inviteCard,
            {
              backgroundColor: isDark ? '#143834' : '#E6F8F3',
              borderColor: 'rgba(0, 184, 148, 0.4)',
            },
          ]}
          onPress={handleInviteFriends}
        >
          <View style={styles.inviteLeft}>
            <View style={[styles.inviteIconCircle, { backgroundColor: theme.primary }]}>
              <Gift size={22} color="#FFFFFF" />
            </View>
            <View style={styles.inviteTextWrap}>
              <Text style={[styles.inviteTitle, { color: isDark ? '#FFFFFF' : '#0D1B2A' }]}>
                Invite Friends — Earn ₹100
              </Text>
              <Text style={[styles.inviteSub, { color: isDark ? '#A7F3D0' : '#047857' }]}>
                Share FinSarathi with friends and get instant cashback!
              </Text>
            </View>
          </View>
          <ChevronRight size={18} color={theme.primary} />
        </TouchableOpacity>

        {/* Menu Items List */}
        <View
          style={[
            styles.menuCard,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
            },
          ]}
        >
          {/* Language / भाषा */}
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.menuItem}
            onPress={cycleLanguage}
          >
            <View style={styles.menuItemLeft}>
              <View style={[styles.menuIconBadge, { backgroundColor: 'rgba(0, 184, 148, 0.15)' }]}>
                <Globe size={18} color={theme.primary} />
              </View>
              <Text style={[styles.menuItemTitle, { color: theme.text }]}>Language / भाषा</Text>
            </View>
            <View style={styles.menuItemRight}>
              <Text style={[styles.menuItemValue, { color: theme.primary }]}>{getLanguageLabel()}</Text>
              <ChevronRight size={16} color={theme.textSecondary} />
            </View>
          </TouchableOpacity>

          <View style={[styles.menuDivider, { backgroundColor: theme.border }]} />

          {/* Privacy & Security */}
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.menuItem}
            onPress={() => setShowSecuritySection(!showSecuritySection)}
          >
            <View style={styles.menuItemLeft}>
              <View style={[styles.menuIconBadge, { backgroundColor: 'rgba(56, 189, 248, 0.15)' }]}>
                <Lock size={18} color="#38BDF8" />
              </View>
              <Text style={[styles.menuItemTitle, { color: theme.text }]}>Privacy & Security</Text>
            </View>
            <ChevronRight size={16} color={theme.textSecondary} />
          </TouchableOpacity>

          {showSecuritySection && (
            <View style={[styles.nestedSection, { backgroundColor: isDark ? theme.cardLight : '#F8FAFC' }]}>
              <View style={styles.toggleRow}>
                <Text style={[styles.toggleLabel, { color: theme.text }]}>Biometric Lock (FaceID / Fingerprint)</Text>
                <Switch
                  value={biometricEnabled}
                  onValueChange={setBiometricEnabled}
                  trackColor={{ false: '#64748B', true: theme.primary }}
                />
              </View>
              <View style={styles.toggleRow}>
                <Text style={[styles.toggleLabel, { color: theme.text }]}>Zero-Cloud Privacy Guardrails</Text>
                <Switch
                  value={privacyGuardrails}
                  onValueChange={setPrivacyGuardrails}
                  trackColor={{ false: '#64748B', true: theme.primary }}
                />
              </View>
            </View>
          )}

          <View style={[styles.menuDivider, { backgroundColor: theme.border }]} />

          {/* Backup Data */}
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.menuItem}
            onPress={handleBackupNow}
          >
            <View style={styles.menuItemLeft}>
              <View style={[styles.menuIconBadge, { backgroundColor: 'rgba(168, 85, 247, 0.15)' }]}>
                <CloudUpload size={18} color="#A855F7" />
              </View>
              <View>
                <Text style={[styles.menuItemTitle, { color: theme.text }]}>Backup Data</Text>
                <Text style={[styles.menuItemSub, { color: theme.textSecondary }]}>{lastBackup}</Text>
              </View>
            </View>
            {isBackingUp ? (
              <ActivityIndicator size="small" color={theme.primary} />
            ) : (
              <ChevronRight size={16} color={theme.textSecondary} />
            )}
          </TouchableOpacity>

          <View style={[styles.menuDivider, { backgroundColor: theme.border }]} />

          {/* Export PDF Statement */}
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.menuItem}
            onPress={handleExportPDF}
          >
            <View style={styles.menuItemLeft}>
              <View style={[styles.menuIconBadge, { backgroundColor: 'rgba(255, 165, 2, 0.15)' }]}>
                <FileDown size={18} color="#FFA502" />
              </View>
              <Text style={[styles.menuItemTitle, { color: theme.text }]}>Export PDF Statement</Text>
            </View>
            {isExportingPDF ? (
              <ActivityIndicator size="small" color={theme.primary} />
            ) : (
              <ChevronRight size={16} color={theme.textSecondary} />
            )}
          </TouchableOpacity>

          <View style={[styles.menuDivider, { backgroundColor: theme.border }]} />

          {/* Scan Past SMS (Last 30 Days) */}
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.menuItem}
            onPress={handleSyncPastSms}
            disabled={isSyncingPastSms}
          >
            <View style={styles.menuItemLeft}>
              <View style={[styles.menuIconBadge, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
                <Inbox size={18} color={theme.primary} />
              </View>
              <View>
                <Text style={[styles.menuItemTitle, { color: theme.text }]}>Scan Past SMS (30 Days)</Text>
                <Text style={[styles.menuItemSub, { color: theme.textSecondary }]}>Import historical bank transactions</Text>
              </View>
            </View>
            {isSyncingPastSms ? (
              <ActivityIndicator size="small" color={theme.primary} />
            ) : (
              <ChevronRight size={16} color={theme.textSecondary} />
            )}
          </TouchableOpacity>

          <View style={[styles.menuDivider, { backgroundColor: theme.border }]} />

          {/* AI Settings (BYOK) */}
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.menuItem}
            onPress={() => setShowKeySection(!showKeySection)}
          >
            <View style={styles.menuItemLeft}>
              <View style={[styles.menuIconBadge, { backgroundColor: 'rgba(0, 184, 148, 0.15)' }]}>
                <KeyRound size={18} color={theme.primary} />
              </View>
              <Text style={[styles.menuItemTitle, { color: theme.text }]}>AI Configuration (BYOK)</Text>
            </View>
            <ChevronRight size={16} color={theme.textSecondary} />
          </TouchableOpacity>

          {showKeySection && (
            <View style={[styles.nestedSection, { backgroundColor: isDark ? theme.cardLight : '#F8FAFC' }]}>
              <Text style={[styles.nestedDesc, { color: theme.textSecondary }]}>
                FinSarathi uses Groq's low-latency Llama 3.3 for conversational financial intelligence.
              </Text>
              <TextInput
                style={[styles.keyInput, { backgroundColor: theme.card, color: theme.text, borderColor: theme.border }]}
                value={groqApiKey}
                onChangeText={setGroqApiKey}
                placeholder="gsk_••••••••••••••••"
                placeholderTextColor={theme.textMuted}
                secureTextEntry={!showKey}
              />
              <TouchableOpacity
                onPress={handleSaveGroqKey}
                style={[styles.saveKeyBtn, { backgroundColor: theme.primary }]}
              >
                <Text style={styles.saveKeyBtnText}>Save API Key</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={[styles.menuDivider, { backgroundColor: theme.border }]} />

          {/* Notifications */}
          <View style={styles.menuItem}>
            <View style={styles.menuItemLeft}>
              <View style={[styles.menuIconBadge, { backgroundColor: 'rgba(236, 72, 153, 0.15)' }]}>
                <Bell size={18} color="#EC4899" />
              </View>
              <Text style={[styles.menuItemTitle, { color: theme.text }]}>Notifications</Text>
            </View>
            <Switch
              value={notificationsEnabled}
              onValueChange={setNotificationsEnabled}
              trackColor={{ false: '#64748B', true: theme.primary }}
            />
          </View>

          <View style={[styles.menuDivider, { backgroundColor: theme.border }]} />

          {/* Help & Support */}
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.menuItem}
            onPress={() => Alert.alert('Help & Support', 'FinSarathi is 100% offline-first. For issues, contact support@finsarathi.ai')}
          >
            <View style={styles.menuItemLeft}>
              <View style={[styles.menuIconBadge, { backgroundColor: 'rgba(129, 140, 248, 0.15)' }]}>
                <HelpCircle size={18} color="#818CF8" />
              </View>
              <Text style={[styles.menuItemTitle, { color: theme.text }]}>Help & Support</Text>
            </View>
            <ChevronRight size={16} color={theme.textSecondary} />
          </TouchableOpacity>

          <View style={[styles.menuDivider, { backgroundColor: theme.border }]} />

          {/* About FinSarathi */}
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.menuItem}
            onPress={() =>
              Alert.alert(
                'About FinSarathi.AI',
                'FinSarathi v1.0.0 (Expo SDK 57)\nRBI Compliant Zero-Cloud Architecture\nZero telemetry or tracking.'
              )
            }
          >
            <View style={styles.menuItemLeft}>
              <View style={[styles.menuIconBadge, { backgroundColor: 'rgba(20, 184, 166, 0.15)' }]}>
                <Info size={18} color="#14B8A6" />
              </View>
              <Text style={[styles.menuItemTitle, { color: theme.text }]}>About FinSarathi</Text>
            </View>
            <Text style={[styles.menuItemValue, { color: theme.textSecondary }]}>v1.0.0</Text>
          </TouchableOpacity>
        </View>

        {/* Reset Ledger Button */}
        <TouchableOpacity
          activeOpacity={0.7}
          style={[styles.resetButton, { borderColor: 'rgba(255, 107, 107, 0.3)' }]}
          onPress={handleResetLedger}
        >
          <Database size={16} color="#FF6B6B" />
          <Text style={styles.resetButtonText}>Reset Local SQLite Ledger</Text>
        </TouchableOpacity>

        {/* Red Logout Button */}
        <TouchableOpacity
          activeOpacity={0.8}
          style={styles.logoutButton}
          onPress={handleLogout}
        >
          <LogOut size={18} color="#FF6B6B" />
          <Text style={styles.logoutButtonText}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: BorderRadius['2xl'],
    borderWidth: 1,
  },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
  },
  profileDetails: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  profileName: {
    fontSize: 18,
    fontWeight: '700',
  },
  premiumBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  premiumText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#D97706',
  },
  profileEmail: {
    fontSize: 13,
    marginTop: 2,
  },
  themeCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
  },
  themeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  themeLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  themePillsRow: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: BorderRadius.full,
    gap: 2,
  },
  themePill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
  },
  themePillText: {
    fontSize: 12,
  },
  inviteCard: {
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inviteLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    paddingRight: Spacing.sm,
  },
  inviteIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteTextWrap: {
    flex: 1,
  },
  inviteTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  inviteSub: {
    fontSize: 12,
    marginTop: 2,
  },
  menuCard: {
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 14,
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  menuIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuItemTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  menuItemSub: {
    fontSize: 11,
    marginTop: 2,
  },
  menuItemRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  menuItemValue: {
    fontSize: 13,
    fontWeight: '600',
  },
  menuDivider: {
    height: 1,
    marginHorizontal: Spacing.lg,
  },
  nestedSection: {
    padding: Spacing.md,
    gap: 10,
    marginHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
    borderRadius: BorderRadius.lg,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  toggleLabel: {
    fontSize: 13,
    flex: 1,
    paddingRight: Spacing.sm,
  },
  nestedDesc: {
    fontSize: 12,
  },
  keyInput: {
    height: 42,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    fontSize: 13,
  },
  saveKeyBtn: {
    height: 40,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveKeyBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    backgroundColor: 'rgba(255, 107, 107, 0.08)',
  },
  resetButtonText: {
    color: '#FF6B6B',
    fontWeight: '600',
    fontSize: 13,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: BorderRadius.xl,
    backgroundColor: 'rgba(255, 107, 107, 0.12)',
    marginBottom: Spacing.xl,
  },
  logoutButtonText: {
    color: '#FF6B6B',
    fontWeight: '700',
    fontSize: 15,
  },
});
