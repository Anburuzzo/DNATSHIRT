export const theme = {
  colors: {
    ink: "#111111",
    text: "#191919",
    muted: "#737373",
    subtle: "#A3A3A3",
    canvas: "#FFFFFF",
    surface: "#F3F3F3",
    border: "#E5E5E5",
    accent: "#6B5CE7",
    success: "#15803D",
    danger: "#B91C1C",
  },
  space: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 },
  // One layout system for every page (audit 2026-12-29): customer pages
  // inset 18, admin pages inset 16, headers below. Keep new pages on these.
  layout: { pagePadding: 18, adminPadding: 16, pageTop: 14, headerGap: 20, sectionGap: 18 },
  type: {
    eyebrow: { fontSize: 11, lineHeight: 14, fontWeight: "800", letterSpacing: 1.5 },
    pageTitle: { fontSize: 32, lineHeight: 37, fontWeight: "900", letterSpacing: -1 },
    subtitle: { fontSize: 14, lineHeight: 20 },
    adminTitle: { fontSize: 22, lineHeight: 27, fontWeight: "800" },
    adminSubtitle: { fontSize: 13, lineHeight: 18 },
  },
  radius: { sm: 4, md: 8, lg: 14, full: 999 },
};

export type ThemeColors = typeof theme.colors;
