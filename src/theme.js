import { createContext, useContext } from "react";

// Modern, clean color palette inspired by top fitness apps

const baseLight = {
  background: "#F2F4F7",
  card: "#FFFFFF",
  cardEditing: "#4F6DF5",
  text: "#111827",
  textSecondary: "#4B5563",
  textMuted: "#9CA3AF",
  textInverse: "#FFFFFF",
  primary: "#4F6DF5",
  primaryLight: "#818CF8",
  danger: "#EF4444",
  success: "#10B981",
  border: "#E5E7EB",
  borderLight: "#F3F4F6",
  inputBg: "#FFFFFF",
  inputBgAlt: "#F9FAFB",
  headerBg: "#FFFFFF",
  tabBarBg: "#FFFFFF",
  statBlue: "#EEF2FF",
  statGreen: "#ECFDF5",
  statPink: "#FDF2F8",
  statOrange: "#FFF7ED",
  statPurple: "#F5F3FF",
  bubbleUser: "#4F6DF5",
  bubbleAi: "#FFFFFF",
  addButtonBg: "#EEF2FF",
  addSetBg: "#EEF2FF",
  placeholder: "#9CA3AF",
  shadow: "rgba(0,0,0,0.06)",
};

const baseDark = {
  background: "#0B0F1A",
  card: "#151B2E",
  cardEditing: "#6C8AFF",
  text: "#F9FAFB",
  textSecondary: "#D1D5DB",
  textMuted: "#9CA3AF",
  textInverse: "#FFFFFF",
  primary: "#6C8AFF",
  primaryLight: "#818CF8",
  danger: "#F87171",
  success: "#34D399",
  border: "#1F2937",
  borderLight: "#1A2235",
  inputBg: "#1A2235",
  inputBgAlt: "#131929",
  headerBg: "#0E1425",
  tabBarBg: "#0E1425",
  statBlue: "#172044",
  statGreen: "#0D2818",
  statPink: "#2D1226",
  statOrange: "#2D2412",
  statPurple: "#1E1535",
  bubbleUser: "#4F6DF5",
  bubbleAi: "#151B2E",
  addButtonBg: "#172044",
  addSetBg: "#172044",
  placeholder: "#6B7280",
  shadow: "rgba(0,0,0,0.3)",
};

const colorBlindAdjustments = {
  deuteranopia: {
    danger: "#E67E00",
    statGreen: "#D4E8FD",
    statPink: "#FDE8D4",
    statOrange: "#E8E0FD",
  },
  protanopia: {
    danger: "#D4A017",
    statGreen: "#D4E8FD",
    statPink: "#FDF0D4",
    statOrange: "#E8E0FD",
  },
  tritanopia: {
    primary: "#009688",
    primaryLight: "#26A69A",
    cardEditing: "#009688",
    bubbleUser: "#009688",
    statBlue: "#E0F2F1",
    statOrange: "#FCE4EC",
    addButtonBg: "#E0F2F1",
    addSetBg: "#E0F5F3",
  },
};

const colorBlindAdjustmentsDark = {
  deuteranopia: {
    danger: "#E67E00",
    statGreen: "#1A2E3E",
    statPink: "#3E2E1A",
    statOrange: "#2A1A3E",
  },
  protanopia: {
    danger: "#D4A017",
    statGreen: "#1A2E3E",
    statPink: "#3E341A",
    statOrange: "#2A1A3E",
  },
  tritanopia: {
    primary: "#26A69A",
    primaryLight: "#4DB6AC",
    cardEditing: "#26A69A",
    bubbleUser: "#26A69A",
    statBlue: "#1A2E2D",
    statOrange: "#3E1A2A",
    addButtonBg: "#1A2E2D",
    addSetBg: "#1A2E2B",
  },
};

export function getThemeColors(theme, colorBlindMode) {
  const base = theme === "dark" ? { ...baseDark } : { ...baseLight };

  if (colorBlindMode && colorBlindMode !== "none") {
    const adjustments =
      theme === "dark"
        ? colorBlindAdjustmentsDark[colorBlindMode]
        : colorBlindAdjustments[colorBlindMode];
    if (adjustments) {
      Object.assign(base, adjustments);
    }
  }

  return base;
}

export const ThemeContext = createContext({
  colors: baseLight,
  settings: { theme: "light", colorBlindMode: "none", weightUnit: "lbs" },
  updateSettings: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}
