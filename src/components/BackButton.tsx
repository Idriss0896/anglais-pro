import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft } from "@/lib/icons";
import { cn } from "@/lib/utils";

/**
 * Page parente utilisée quand l'historique est vide (lien direct, PWA rouverte).
 * On évite ainsi de renvoyer l'utilisateur hors de l'application.
 */
const PARENTS: Record<string, string> = {
  "/learn": "/accueil",
  "/grammar": "/learn",
  "/vocabulary": "/learn",
  "/expressions": "/learn",
  "/practice": "/accueil",
  "/exercices": "/accueil",
  "/practice/flashcards": "/practice",
  "/progress": "/accueil",
  "/reglages": "/accueil",
  "/profile": "/accueil",
};

const HOME = "/accueil";

export function useGoBack(fallback: string = HOME) {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return useCallback(() => {
    const historyIndex = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (historyIndex > 0) {
      navigate(-1);
      return;
    }
    navigate(PARENTS[pathname] ?? fallback);
  }, [navigate, pathname, fallback]);
}

interface BackButtonProps {
  /** Affiche le libellé « Retour » à côté de la flèche. */
  showLabel?: boolean;
  /** Cible de secours si l'historique est vide. */
  fallback?: string;
  className?: string;
}

/**
 * Bouton de retour réutilisable, pensé pour les barres supérieures violettes.
 * Il revient en arrière si possible, sinon remonte vers la page parente.
 */
export function BackButton({ showLabel = false, fallback = HOME, className }: BackButtonProps) {
  const goBack = useGoBack(fallback);

  return (
    <button
      type="button"
      onClick={goBack}
      aria-label="Revenir en arrière"
      title="Revenir en arrière"
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-white/14 font-semibold text-white ring-1 ring-white/25 transition-[background-color,transform] duration-200 hover:bg-white/22 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70",
        showLabel ? "h-11 px-3.5 text-[13px]" : "h-11 w-11",
        className,
      )}
    >
      <ArrowLeft size={showLabel ? 18 : 19} />
      {showLabel && <span>Retour</span>}
    </button>
  );
}
