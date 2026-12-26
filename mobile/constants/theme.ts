import { MD3DarkTheme, type MD3Theme } from "react-native-paper"

export const colors = {
  background: "#050505",
  surface: "#111113",
  surfaceElevated: "#18181B",
  card: "#151517",
  border: "#26262A",
  text: "#FAFAFA",
  textMuted: "#A1A1AA",
  textFaint: "#71717A",
  primary: "#22C55E",
  primaryBright: "#4ADE80",
  primaryDark: "#15803D",
  primarySoft: "rgba(34, 197, 94, 0.14)",
  danger: "#F87171",
  dangerSoft: "rgba(248, 113, 113, 0.14)",
  warning: "#FBBF24",
  warningSoft: "rgba(251, 191, 36, 0.14)",
  info: "#60A5FA",
  white: "#FFFFFF",
  black: "#000000",
} as const

export const radius = {
  sm: 10,
  md: 16,
  lg: 22,
  pill: 999,
} as const

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
} as const

export const paperTheme: MD3Theme = {
  ...MD3DarkTheme,
  dark: true,
  roundness: 14,
  colors: {
    ...MD3DarkTheme.colors,
    primary: colors.primary,
    onPrimary: "#052E16",
    primaryContainer: "#0F2A1B",
    onPrimaryContainer: colors.primaryBright,
    secondary: colors.primaryBright,
    secondaryContainer: "#102418",
    onSecondaryContainer: colors.primaryBright,
    background: colors.background,
    onBackground: colors.text,
    surface: colors.background,
    onSurface: colors.text,
    surfaceVariant: colors.card,
    onSurfaceVariant: colors.textMuted,
    outline: colors.border,
    outlineVariant: colors.border,
    error: colors.danger,
    onError: "#450A0A",
    elevation: {
      ...MD3DarkTheme.colors.elevation,
      level0: "transparent",
      level1: colors.card,
      level2: colors.surfaceElevated,
      level3: colors.surfaceElevated,
      level4: colors.surfaceElevated,
      level5: colors.surfaceElevated,
    },
  },
}
