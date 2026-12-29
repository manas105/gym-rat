import { Platform } from 'react-native';

export const colors = {
  // Light Mode warm stone surfaces (Rook module 1519487987)
  canvas: '#FFFFFF',
  canvasWarm: '#FDFCFB',
  surface: '#F0EEEB',
  surfacePressed: '#E5E2DD',
  border: '#E4E1DC',
  toggleOff: '#D9D6D1',

  // Text hierarchy
  textPrimary: '#141312',
  textSecondary: '#6F6B66',
  textMuted: '#9C9790',

  // Primary buttons
  buttonDark: '#161514',
  buttonDarkText: '#FFFFFF',

  // Brand Accent — Ember Crimson
  ember: '#B53227',
  emberBright: '#C83B2E',
  emberDeep: '#5E1812',
  emberGlow: '#9E2A1F',
  emberSoft: '#F7ECEA',
  emberBorder: '#B53227',

  // Dark Hero / Glass Overlay tokens
  heroBase: '#14100E',
  heroSurface: '#1E1916',
  glass: 'rgba(255, 255, 255, 0.09)',
  glassStrong: 'rgba(255, 255, 255, 0.14)',
  glassBorder: 'rgba(255, 255, 255, 0.14)',
  heroText: '#F5F3F0',
  heroMuted: 'rgba(245, 243, 240, 0.68)',

  // Positive / delta sage-mint
  sageBg: '#E1EFEA',
  sageText: '#266B54',

  // Tab bar
  tabInactive: '#8A857E',
  tabActiveBg: '#F0EEEB',
} as const;

export const radii = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
} as const;

export const shadows = {
  floatingBar: Platform.select({
    ios: {
      shadowColor: '#141312',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.12,
      shadowRadius: 18,
    },
    android: {
      elevation: 10,
    },
    default: {
      shadowColor: '#141312',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.12,
      shadowRadius: 18,
    },
  }),
  soft: Platform.select({
    ios: {
      shadowColor: '#141312',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 12,
    },
    android: {
      elevation: 4,
    },
    default: {
      shadowColor: '#141312',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 12,
    },
  }),
} as const;

export const tabularNum = {
  fontVariant: ['tabular-nums' as const],
};
