/**
 * Une teinte par destination. Le violet reste la couleur de la coquille ;
 * ces accents servent uniquement aux tuiles d'icônes (menu latéral, raccourcis
 * de l'accueil) pour aider à reconnaître un écran d'un coup d'œil.
 */
export type AccentKey =
  | "amber"
  | "sky"
  | "indigo"
  | "emerald"
  | "orange"
  | "violet"
  | "cyan"
  | "rose"
  | "slate";

export interface AccentStyle {
  /** Fond de la tuile au repos. */
  soft: string;
  /** Couleur de l'icône au repos. */
  bright: string;
  /** Liseré intérieur de la tuile au repos. */
  ring: string;
  /** Fond de la tuile quand la destination est active. */
  solid: string;
  /** Ombre portée de la tuile active. */
  glow: string;
}

export const ACCENTS: Record<AccentKey, AccentStyle> = {
  amber: {
    soft: "rgba(251,191,36,0.26)",
    bright: "#fde68a",
    ring: "rgba(252,211,77,0.42)",
    solid: "#d97706",
    glow: "rgba(217,119,6,0.45)",
  },
  sky: {
    soft: "rgba(56,189,248,0.26)",
    bright: "#bae6fd",
    ring: "rgba(125,211,252,0.42)",
    solid: "#0284c7",
    glow: "rgba(2,132,199,0.45)",
  },
  indigo: {
    soft: "rgba(129,140,248,0.28)",
    bright: "#e0e7ff",
    ring: "rgba(165,180,252,0.45)",
    solid: "#4f46e5",
    glow: "rgba(79,70,229,0.45)",
  },
  emerald: {
    soft: "rgba(52,211,153,0.26)",
    bright: "#a7f3d0",
    ring: "rgba(110,231,183,0.42)",
    solid: "#059669",
    glow: "rgba(5,150,105,0.45)",
  },
  orange: {
    soft: "rgba(251,146,60,0.26)",
    bright: "#fed7aa",
    ring: "rgba(253,186,116,0.42)",
    solid: "#ea580c",
    glow: "rgba(234,88,12,0.45)",
  },
  violet: {
    soft: "rgba(192,132,252,0.28)",
    bright: "#f3e8ff",
    ring: "rgba(216,180,254,0.45)",
    solid: "#9333ea",
    glow: "rgba(147,51,234,0.45)",
  },
  cyan: {
    soft: "rgba(45,212,191,0.26)",
    bright: "#ccfbf1",
    ring: "rgba(94,234,212,0.42)",
    solid: "#0d9488",
    glow: "rgba(13,148,136,0.45)",
  },
  rose: {
    soft: "rgba(251,113,133,0.26)",
    bright: "#fecdd3",
    ring: "rgba(253,164,175,0.42)",
    solid: "#e11d48",
    glow: "rgba(225,29,72,0.45)",
  },
  slate: {
    soft: "rgba(148,163,184,0.24)",
    bright: "#e2e8f0",
    ring: "rgba(203,213,225,0.40)",
    solid: "#475569",
    glow: "rgba(71,85,105,0.45)",
  },
};
