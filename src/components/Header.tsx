import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Bell, Sparkles, ShieldCheck } from 'lucide-react-native';
import { useTheme, Spacing, Typography, BorderRadius } from '../utils/theme';
import { SupportedLanguage } from '../types';
import { useLanguage } from '../context/LanguageContext';

interface HeaderProps {
  userName?: string;
  activeLanguage?: SupportedLanguage;
  onLanguageChange?: (lang: SupportedLanguage) => void;
  onNotificationPress?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  userName = 'Mayur',
  activeLanguage: propLang,
  onLanguageChange: propOnChange,
  onNotificationPress,
}) => {
  const { theme, isDark } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const currentLang = propLang || language;
  const languages: SupportedLanguage[] = ['EN', 'HI', 'MR'];

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  const handleLanguageSelect = (lang: SupportedLanguage) => {
    setLanguage(lang);
    if (propOnChange) {
      propOnChange(lang);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Decorative Gradient Header Card */}
      <View
        style={[
          styles.headerCard,
          {
            backgroundColor: isDark ? '#142738' : '#E8F5F1',
            borderColor: isDark ? 'rgba(0, 184, 148, 0.25)' : 'rgba(0, 184, 148, 0.3)',
          },
        ]}
      >
        <View style={styles.topRow}>
          {/* Left: Greeting + Live pill */}
          <View style={styles.greetingSection}>
            <View style={styles.liveBadgeRow}>
              <View style={styles.liveIndicator}>
                <View style={[styles.liveDot, { backgroundColor: theme.primary }]} />
                <Text style={[styles.liveText, { color: theme.primary }]}>Live</Text>
              </View>
              <View style={[styles.safeBadge, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)' }]}>
                <ShieldCheck size={11} color={theme.primary} />
                <Text style={[styles.safeBadgeText, { color: theme.textSecondary }]}>Zero-Cloud</Text>
              </View>
            </View>
            <Text style={[styles.greetingTitle, { color: theme.text }]}>
              {getGreeting()}, {userName} 👋
            </Text>
            <Text style={[styles.greetingSub, { color: theme.textSecondary }]}>
              FinSarathi AI Financial Copilot
            </Text>
          </View>

          {/* Right: Bell & Language Chips */}
          <View style={styles.actionsColumn}>
            <View style={styles.iconsRow}>
              <TouchableOpacity
                activeOpacity={0.7}
                style={[
                  styles.iconButton,
                  {
                    backgroundColor: isDark ? theme.card : '#FFFFFF',
                    borderColor: theme.border,
                  },
                ]}
                onPress={onNotificationPress}
              >
                <Bell size={18} color={theme.text} />
                <View style={[styles.notificationDot, { backgroundColor: theme.primary }]} />
              </TouchableOpacity>
            </View>

            {/* Language Chips */}
            <View
              style={[
                styles.langRow,
                {
                  backgroundColor: isDark ? theme.card : '#FFFFFF',
                  borderColor: theme.border,
                },
              ]}
            >
              {languages.map((lang, index) => {
                const isActive = currentLang === lang;
                return (
                  <React.Fragment key={lang}>
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => handleLanguageSelect(lang)}
                      style={[
                        styles.langChip,
                        isActive && { backgroundColor: theme.primary },
                      ]}
                    >
                      <Text
                        style={[
                          styles.langChipText,
                          {
                            color: isActive
                              ? '#FFFFFF'
                              : theme.textSecondary,
                            fontWeight: isActive ? '700' : '500',
                          },
                        ]}
                      >
                        {lang}
                      </Text>
                    </TouchableOpacity>
                    {index < languages.length - 1 && (
                      <View style={[styles.langDivider, { backgroundColor: theme.border }]} />
                    )}
                  </React.Fragment>
                );
              })}
            </View>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  headerCard: {
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 3,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  greetingSection: {
    flex: 1,
    paddingRight: Spacing.md,
  },
  liveBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0, 184, 148, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  liveText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  safeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
  },
  safeBadgeText: {
    fontSize: 10,
    fontWeight: '600',
  },
  greetingTitle: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.2,
    marginBottom: 2,
  },
  greetingSub: {
    fontSize: 12,
    fontWeight: '500',
  },
  actionsColumn: {
    alignItems: 'flex-end',
    gap: 8,
  },
  iconsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    position: 'relative',
  },
  notificationDot: {
    position: 'absolute',
    top: 7,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: BorderRadius.full,
    padding: 3,
    borderWidth: 1,
  },
  langChip: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
  },
  langChipText: {
    fontSize: 11,
  },
  langDivider: {
    width: 1,
    height: 12,
  },
});
