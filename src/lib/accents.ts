/**
 * Une teinte par destination. Le violet reste la couleur de la coquille ;
 * ces accents servent uniquement aux pastilles d'icônes du menu latéral, pour
 * reconnaître un écran d'un coup d'œil sans transformer le menu en arc-en-ciel.
 *
 * Les teintes « deep » sont choisies pour rester lisibles sur la pastille
 * claire du menu (contraste ≥ 4,5:1), les teintes « solid » pour porter une
 * icône blanche quand l'entrée est active.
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
  /** Couleur de l'icône au repos, sur la pastille claire. */
  deep: string;
  /** Liseré de la pastille au repos. */
  ring: string;
  /** Pastille pleine quand la destination est active. */
  solid: string;
  /** Ombre portée de la pastille active. */
  glow: string;
}

export const ACCENTS: Record<AccentKey, AccentStyle> = {
  amber: {
    deep: "#b45309",
    ring: "rgba(217,119,6,0.30)",
    solid: "#d97706",
    glow: "rgba(217,119,6,0.45)",
  },
  sky: {
    deep: "#0369a1",
    ring: "rgba(2,132,199,0.28)",
    solid: "#0284c7",
    glow: "rgba(2,132,199,0.45)",
  },
  indigo: {
    deep: "#4338ca",
    ring: "rgba(79,70,229,0.28)",
    solid: "#4f46e5",
    glow: "rgba(79,70,229,0.45)",
  },
  emerald: {
    deep: "#047857",
    ring: "rgba(5,150,105,0.28)",
    solid: "#059669",
    glow: "rgba(5,150,105,0.45)",
  },
  orange: {
    deep: "#c2410c",
    ring: "rgba(234,88,12,0.28)",
    solid: "#ea580c",
    glow: "rgba(234,88,12,0.45)",
  },
  violet: {
    deep: "#7e22ce",
    ring: "rgba(147,51,234,0.28)",
    solid: "#9333ea",
    glow: "rgba(147,51,234,0.45)",
  },
  cyan: {
    deep: "#0f766e",
    ring: "rgba(13,148,136,0.28)",
    solid: "#0d9488",
    glow: "rgba(13,148,136,0.45)",
  },
  rose: {
    deep: "#be123c",
    ring: "rgba(225,29,72,0.28)",
    solid: "#e11d48",
    glow: "rgba(225,29,72,0.45)",
  },
  slate: {
    deep: "#475569",
    ring: "rgba(100,116,139,0.28)",
    solid: "#475569",
    glow: "rgba(71,85,105,0.45)",
  },
};
