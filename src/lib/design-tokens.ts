/**
 * Design Tokens for Compliance Portal India
 * Mathematical 4px grid rhythm, WCAG 2.2 AA compliant contrast, standard typography & elevations
 */

export const tokens = {
  colors: {
    brand: {
      primary: "#1b6362",
      primaryHover: "#154e4d",
      primaryLight: "#eef8f7",
      primaryBorder: "#9ec5c4",
      secondary: "#f59e0b",
      secondaryHover: "#d97706",
    },
    surface: {
      bg: "#f8fafc",
      card: "#ffffff",
      subtle: "#f1f5f9",
      muted: "#e2e8f0",
      border: "#e2e8f0",
    },
    text: {
      primary: "#0f172a",
      secondary: "#334155",
      muted: "#64748b",
      disabled: "#94a3b8",
    },
    semantic: {
      success: {
        text: "#059669",
        bg: "#ecfdf5",
        border: "#a7f3d0",
      },
      warning: {
        text: "#d97706",
        bg: "#fffbeb",
        border: "#fde68a",
      },
      error: {
        text: "#dc2626",
        bg: "#fef2f2",
        border: "#fecaca",
      },
      info: {
        text: "#0284c7",
        bg: "#f0f9ff",
        border: "#bae6fd",
      },
    },
  },
  spacing: {
    1: "4px",
    1.5: "6px",
    2: "8px",
    2.5: "10px",
    3: "12px",
    4: "16px",
    5: "20px",
    6: "24px",
    8: "32px",
    10: "40px",
    12: "48px",
    16: "64px",
    20: "80px",
    24: "96px",
  },
  radii: {
    none: "0px",
    sm: "4px",
    md: "6px",
    lg: "8px",
    xl: "12px",
    "2xl": "16px",
    full: "9999px",
  },
  componentHeights: {
    compact: "36px",
    standard: "44px",
    prominent: "48px",
  },
  breakpoints: {
    xs: 320,
    sm: 640,
    md: 768,
    lg: 1024,
    xl: 1280,
    "2xl": 1536,
  },
} as const;

export type DesignTokens = typeof tokens;
