import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
export const palette = {
  light: {
    background: "#f7f8f9",
    foreground: "#101c20",
    card: "#ffffff",
    cardForeground: "#101c20",
    primary: "#0f4c5c",
    primaryForeground: "#ffffff",
    secondary: "#e8ecee",
    secondaryForeground: "#101c20",
    muted: "#e8ecee",
    mutedForeground: "#546268",
    destructive: "#be1e1e",
    destructiveForeground: "#ffffff",
    border: "#e0e5e7",
    input: "#e8ecee",
  },
  dark: {
    background: "#0b1518",
    foreground: "#ecf2f3",
    card: "#132127",
    cardForeground: "#ecf2f3",
    primary: "#5fc4d6",
    primaryForeground: "#061a1f",
    secondary: "#1c2d34",
    secondaryForeground: "#ecf2f3",
    muted: "#1c2d34",
    mutedForeground: "#96aab0",
    destructive: "#ff6961",
    destructiveForeground: "#1e0000",
    border: "#26383f",
    input: "#1c2d34",
  },
} as const;

// The enamelled band at the top of the home screen: its ground, the ink on it and the bar that shows the space taken.
const bandColors = {
  light: { ground: "#0f4c5c", ink: "#ffffff", inkSoft: "#cfdde1", track: "#ffffff2e", button: "#ffffff", buttonInk: "#0f4c5c" },
  dark: { ground: "#123a45", ink: "#ffffff", inkSoft: "#c5d6da", track: "#ffffff2e", button: "#ecf2f3", buttonInk: "#0b2a33" },
} as const;

// The kinds of file on the band's bar of space: light hues that read on its dark ground in both appearances.
export const bandKindColors = ["#82cb9b", "#c6a7eb", "#f0a6c8", "#8cbaf7"] as const;

// The viewer of photos and videos is a dark room in both appearances, so the picture is the only light.
export const viewerColors = { ground: "#000000", ink: "#ffffff", inkSoft: "#ffffffb3", scrim: "#00000099", danger: "#ff8a80" } as const;

// One hue per kind of item, all at the same lightness and strength so no kind shouts over another.
const kindColors = {
  light: { folder: "#008aa5", image: "#368e5b", video: "#8a67b1", audio: "#ac5c84", pdf: "#b45d53", archive: "#a26f17", doc: "#487cbd" },
  dark: { folder: "#62c8df", image: "#82cb9b", video: "#c6a7eb", audio: "#e89dc0", pdf: "#f19f94", archive: "#ddae6c", doc: "#8cbaf7" },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

export function useBandColors() {
  return bandColors[useAppColorScheme()];
}

export function useKindColors() {
  return kindColors[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
