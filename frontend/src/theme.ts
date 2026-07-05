// AEGIS Field Companion — design tokens. Ported 1:1 from the iOS Theme.swift
// palette (assets/aegis-common.css). Dark tactical, burnt-orange brand.

export const colors = {
  primary: "#E8632A", // burnt orange
  red: "#D96A5B", // duress / critical / SOS
  amber: "#D9A441", // due / elevated
  green: "#6FB98F", // ok / accounted
  cyan: "#39C0ED", // location / self
  orange: "#E08A3C", // high

  bg: "#0A0A0A",
  bg2: "#0E0E0E",
  panel: "#121212",
  panel2: "#161616",
  border: "#242424",
  lineSoft: "#1C1C1C",
  ink: "#ECECEC",
  muted: "#8A8A8A",
  faint: "#5D6877",

  onBrand: "#160A05",
};

export const fonts = {
  mono: "JetBrainsMono-Regular",
  monoMed: "JetBrainsMono-Medium",
  monoSemi: "JetBrainsMono-SemiBold",
  monoBold: "JetBrainsMono-Bold",
  display: "Rajdhani-Medium",
  displaySemi: "Rajdhani-SemiBold",
  displayBold: "Rajdhani-Bold",
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 6, md: 12, lg: 20, pill: 999 };

export type Severity = "low" | "elevated" | "high" | "critical";

export function severityColor(s: Severity): string {
  switch (s) {
    case "low":
      return colors.green;
    case "elevated":
      return colors.amber;
    case "high":
      return colors.orange;
    case "critical":
      return colors.red;
    default:
      return colors.amber;
  }
}
