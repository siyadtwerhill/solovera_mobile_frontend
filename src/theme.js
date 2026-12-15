import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { Platform, useColorScheme } from "react-native";
import * as SecureStore from "expo-secure-store";
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from "@expo-google-fonts/plus-jakarta-sans";
import {
  NotoSansMyanmar_400Regular,
  NotoSansMyanmar_500Medium,
  NotoSansMyanmar_600SemiBold,
  NotoSansMyanmar_700Bold,
} from "@expo-google-fonts/noto-sans-myanmar";

export const fontFamily = {
  regular: "SolveraJakartaRegular",
  medium: "SolveraJakartaMedium",
  semibold: "SolveraJakartaSemiBold",
  bold: "SolveraJakartaBold",
  extraBold: "SolveraJakartaExtraBold",
  myanmar: "SolveraMyanmarRegular",
  myanmarMedium: "SolveraMyanmarMedium",
  myanmarSemiBold: "SolveraMyanmarSemiBold",
  myanmarBold: "SolveraMyanmarBold",
};

export const fontAssets = {
  [fontFamily.regular]: PlusJakartaSans_400Regular,
  [fontFamily.medium]: PlusJakartaSans_500Medium,
  [fontFamily.semibold]: PlusJakartaSans_600SemiBold,
  [fontFamily.bold]: PlusJakartaSans_700Bold,
  [fontFamily.extraBold]: PlusJakartaSans_800ExtraBold,
  [fontFamily.myanmar]: NotoSansMyanmar_400Regular,
  [fontFamily.myanmarMedium]: NotoSansMyanmar_500Medium,
  [fontFamily.myanmarSemiBold]: NotoSansMyanmar_600SemiBold,
  [fontFamily.myanmarBold]: NotoSansMyanmar_700Bold,
};

const palettes = {
  light: {
    page: "#F5F7F8",
    surface: "#FFFFFF",
    text: "#10243B",
    textSoft: "#1E344F",
    muted: "#64748B",
    primary: "#15966B",
    primaryDark: "#08734F",
    soft: "#DDF3E9",
    coral: "#FF6B6B",
    warning: "#E3A63A",
    border: "rgba(16,36,59,0.12)",
    field: "#FFFFFF",
    onPrimary: "#FFFFFF",
  },
  dark: {
    page: "#07110E",
    surface: "#0E1D18",
    text: "#E6F2EC",
    textSoft: "#BED4C8",
    muted: "#8FA69A",
    primary: "#3FD8A2",
    primaryDark: "#2DBE8C",
    soft: "#152D24",
    coral: "#FF7878",
    warning: "#E3A63A",
    border: "rgba(230,242,236,0.13)",
    field: "#0B1914",
    onPrimary: "#07110E",
  },
};

const ThemeContext = createContext(null);
const THEME_KEY = "solvera_appearance_mode_v1";

async function readSavedMode() {
  if (Platform.OS === "web") return typeof localStorage === "undefined" ? null : localStorage.getItem(THEME_KEY);
  return SecureStore.getItemAsync(THEME_KEY);
}

async function persistMode(mode) {
  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") localStorage.setItem(THEME_KEY, mode);
    return;
  }
  await SecureStore.setItemAsync(THEME_KEY, mode);
}

export function ThemeProvider({ children }) {
  const systemScheme = useColorScheme();
  const [themeMode, setThemeModeState] = useState("system");

  useEffect(() => {
    let mounted = true;
    readSavedMode().then((mode) => {
      if (mounted && ["system", "light", "dark"].includes(mode)) setThemeModeState(mode);
    }).catch(() => {});
    return () => { mounted = false; };
  }, []);

  const setThemeMode = async (mode) => {
    if (!["system", "light", "dark"].includes(mode)) return;
    setThemeModeState(mode);
    try { await persistMode(mode); } catch { /* apply this session even if the preference cannot be saved */ }
  };

  const resolved = themeMode === "system" ? (systemScheme === "dark" ? "dark" : "light") : themeMode;
  const value = useMemo(() => ({ theme: palettes[resolved], themeMode, setThemeMode }), [resolved, themeMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within ThemeProvider.");
  return context.theme;
}

export function useAppearance() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useAppearance must be used within ThemeProvider.");
  return { themeMode: context.themeMode, setThemeMode: context.setThemeMode };
}

export const colors = palettes.light;
export const radius = { field: 12, card: 16 };
