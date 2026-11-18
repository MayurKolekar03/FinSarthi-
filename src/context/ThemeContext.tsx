import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const THEME_STORAGE_KEY = '@finsarathi_theme_mode';

export interface AppTheme {
  mode: 'dark' | 'light';
  primary: string;
  primaryTeal: string;
  primaryLight: string;
  background: string;
  card: string;
  cardLight: string;
  cardSubtle: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  borderLight: string;
  debit: string;
  debitLight: string;
  credit: string;
  creditLight: string;
  amber: string;
  amberLight: string;
  blue: string;
  purple: string;
  gold: string;
  statusBarStyle: 'light' | 'dark';
}

export const darkTheme: AppTheme = {
  mode: 'dark',
  primary: '#00B894',
  primaryTeal: '#00B894',
  primaryLight: 'rgba(0, 184, 148, 0.15)',
  background: '#0D1B2A',
  card: '#1A2E42',
  cardLight: '#243B53',
  cardSubtle: '#142538',
  text: '#FFFFFF',
  textSecondary: '#8A9BB0',
  textMuted: '#627D98',
  border: 'rgba(255, 255, 255, 0.08)',
  borderLight: 'rgba(255, 255, 255, 0.12)',
  debit: '#FF6B6B',
  debitLight: 'rgba(255, 107, 107, 0.15)',
  credit: '#00B894',
  creditLight: 'rgba(0, 184, 148, 0.15)',
  amber: '#FFA502',
  amberLight: 'rgba(255, 165, 2, 0.15)',
  blue: '#38BDF8',
  purple: '#A855F7',
  gold: '#FFD700',
  statusBarStyle: 'light',
};

export const lightTheme: AppTheme = {
  mode: 'light',
  primary: '#00B894',
  primaryTeal: '#00B894',
  primaryLight: 'rgba(0, 184, 148, 0.12)',
  background: '#F0F4F8',
  card: '#FFFFFF',
  cardLight: '#F8FAFC',
  cardSubtle: '#E2E8F0',
  text: '#1A2E42',
  textSecondary: '#627D98',
  textMuted: '#8A9BB0',
  border: 'rgba(26, 46, 66, 0.08)',
  borderLight: 'rgba(26, 46, 66, 0.14)',
  debit: '#FF6B6B',
  debitLight: 'rgba(255, 107, 107, 0.12)',
  credit: '#00B894',
  creditLight: 'rgba(0, 184, 148, 0.12)',
  amber: '#FFA502',
  amberLight: 'rgba(255, 165, 2, 0.12)',
  blue: '#0284C7',
  purple: '#9333EA',
  gold: '#D97706',
  statusBarStyle: 'dark',
};

export type ThemeMode = 'system' | 'dark' | 'light';

export interface ThemeContextType {
  theme: AppTheme;
  isDark: boolean;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: darkTheme,
  isDark: true,
  themeMode: 'dark',
  setThemeMode: () => {},
  toggleTheme: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemScheme = useColorScheme();
  const [themeMode, setThemeModeState] = useState<ThemeMode>('dark');

  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (saved === 'dark' || saved === 'light' || saved === 'system') {
          setThemeModeState(saved as ThemeMode);
        }
      })
      .catch(() => {});
  }, []);

  const setThemeMode = (mode: ThemeMode) => {
    setThemeModeState(mode);
    AsyncStorage.setItem(THEME_STORAGE_KEY, mode).catch(() => {});
  };

  const isDark = useMemo(() => {
    if (themeMode === 'system') {
      return systemScheme === 'dark';
    }
    return themeMode === 'dark';
  }, [themeMode, systemScheme]);

  const toggleTheme = () => {
    const nextMode: ThemeMode = isDark ? 'light' : 'dark';
    setThemeMode(nextMode);
  };

  const theme: AppTheme = isDark ? darkTheme : lightTheme;

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark,
        themeMode,
        setThemeMode,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
