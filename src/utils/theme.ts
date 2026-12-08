/**
 * FinSarathi FinTech Theme Design System
 * Primary: Teal (#00B894), Dark Navy (#0D1B2A), Dark Card (#1A2E42)
 * Light BG: (#F0F4F8), Light Card: (#FFFFFF)
 */

export {
  ThemeProvider,
  useTheme,
  darkTheme,
  lightTheme,
  type AppTheme,
  type ThemeMode,
  type ThemeContextType,
} from '../context/ThemeContext';

export const Colors = {
  // Brand colors
  primaryTeal: '#00B894',
  emeraldGreen: '#00B894',
  emeraldLight: 'rgba(0, 184, 148, 0.15)',

  // Dark palette
  darkBg: '#0D1B2A',
  cardBg: '#1A2E42',
  cardBgLight: '#243B53',
  primaryNavy: '#0D1B2A',

  // Light palette
  lightBg: '#F0F4F8',
  lightCardBg: '#FFFFFF',

  // Neutrals
  crispWhite: '#FFFFFF',
  slateGray: '#8A9BB0',
  slateLight: '#94A3B8',
  slateSubtle: '#CBD5E1',
  slateBg: '#F0F4F8',
  borderDark: 'rgba(255, 255, 255, 0.08)',
  borderLight: 'rgba(255, 255, 255, 0.12)',

  // Indicators
  debitRed: '#FF6B6B',
  debitLight: 'rgba(255, 107, 107, 0.15)',
  creditGreen: '#00B894',
  amberWarn: '#FFA502',
  amberLight: 'rgba(255, 165, 2, 0.15)',
  blueAccent: '#38BDF8',
  indigoAccent: '#6366F1',
  purpleAccent: '#A855F7',
  gold: '#FFD700',

  // Category Palette for Spending Donut/Visualizer
  categories: {
    'Food & Dining': '#FFA502',
    'Groceries': '#00B894',
    'Fuel & Travel': '#38BDF8',
    'Utilities & Bills': '#818CF8',
    'Shopping': '#EC4899',
    'Salary & Income': '#00B894',
    'Transfer': '#8A9BB0',
    'Health & Wellness': '#14B8A6',
    'Entertainment': '#A855F7',
    'Other': '#627D98',
  } as Record<string, string>,
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

export const BorderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  full: 9999,
};

const fontSizes = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 17,
  xl: 20,
  '2xl': 24,
  '3xl': 28,
  '4xl': 34,
};

const fontWeights = {
  normal: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
  extrabold: '800' as const,
};

export const Typography = {
  ...fontSizes,
  fontSize: fontSizes,
  fontWeight: fontWeights,
};
