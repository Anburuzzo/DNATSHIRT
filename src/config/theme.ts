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
  radius: { sm: 4, md: 8, lg: 14, full: 999 },
};

export type ThemeColors = typeof theme.colors;
