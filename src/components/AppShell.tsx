import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type RefObject,
} from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  BarChart3,
  BookOpen,
  ChevronRight,
  Dumbbell,
  Home,
  LayoutGrid,
  Lightbulb,
  ListChecks,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Shapes,
  WifiOff,
  X,
} from "@/lib/icons";
import { useAuth } from "@/auth/AuthProvider";
import { BackButton } from "./BackButton";
import { GuestBanner } from "./GuestBanner";
import { HeaderStat } from "./HeaderStat";
import { Logo } from "./Logo";
import { MaterialIcon } from "./MaterialIcon";
import { ProgressRing } from "./ProgressRing";
import { QuickSearch } from "./QuickSearch";
import { UserAvatar } from "./UserAvatar";
import { UserMenu } from "./UserMenu";
import { useProgressStore, completedCount } from "@/store/useProgressStore";
import { getRank } from "@/lib/achievements";
import { ACCENTS } from "@/lib/accents";
import { cn, formatNumber, percent, plural } from "@/lib/utils";
import { TOTAL_PHRASES, TOTAL_QUESTIONS, TOTAL_UNITS } from "@/data/overview";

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

interface NavItem {
  to: string;
  label: string;
  icon: typeof Home;
  accent: AccentKey;
  end?: boolean;
}

const primaryNav: NavItem[] = [
  { to: "/accueil", label: "Accueil", icon: Home, accent: "amber", end: true },
  { to: "/learn", label: "Parcours", icon: LayoutGrid, accent: "sky" },
  { to: "/grammar", label: "Grammaire", icon: BookOpen, accent: "indigo" },
  { to: "/vocabulary", label: "Vocabulaire", icon: Shapes, accent: "emerald" },
  { to: "/expressions", label: "Expressions", icon: MessageCircle, accent: "orange" },
];

const trainingNav: NavItem[] = [
  { to: "/practice", label: "Réviser", icon: Dumbbell, accent: "violet" },
  { to: "/exercices", label: "Exercices", icon: ListChecks, accent: "cyan" },
  { to: "/progress", label: "Progression", icon: BarChart3, accent: "rose" },
  { to: "/reglages", label: "Réglages", icon: Settings, accent: "orange" },
];

const footerNav: { title: string; links: { label: string; to: string }[] }[] = [
  {
    title: "Apprendre",
    links: [
      { label: "Parcours", to: "/learn" },
      { label: "Grammaire", to: "/grammar" },
      { label: "Vocabulaire", to: "/vocabulary" },
      { label: "Expressions", to: "/expressions" },
    ],
  },
  {
    title: "S'entraîner",
    links: [
      { label: "Réviser", to: "/practice" },
      { label: "Cartes mémoire", to: "/practice/flashcards" },
      { label: "Ma progression", to: "/progress" },
    ],
  },
  {
    title: "Mon compte",
    links: [
      { label: "Se connecter", to: "/auth" },
      { label: "Créer un compte", to: "/auth?mode=signup" },
      { label: "Réglages", to: "/reglages" },
    ],
  },
];

const SIDEBAR_KEY = "anglais-pro:sidebar";

/** Violet uni de la coquille (barre latérale et barre supérieure). */
const SHELL = "app-shell-glow";
/** Violet plus profond du pied de page. */
const SHELL_DEEP = "bg-[#2e1065]";

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(() => {
    if (typeof window === "undefined") return true;
    return window.matchMedia("(min-width: 1024px)").matches;
  });

  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const onChange = () => setIsDesktop(query.matches);
    onChange();
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  return isDesktop;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    // Laisse la première peinture se faire : `scrollTo` au montage forçait un
    // reflow de ~65 ms pour mesurer le document avant de l'afficher.
    const timer = window.setTimeout(() => {
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);
  return null;
}

/**
 * Sur mobile, la page ne doit jamais glisser latéralement ni se laisser
 * pincer. On combine le verrou CSS (`overflow-x: clip`, `touch-action`) avec
 * ce garde-fou : toute dérive horizontale est ramenée à zéro, et un geste
 * franchement horizontal est bloqué hors des listes qui défilent d'elles-mêmes.
 */
function useHorizontalLock() {
  useEffect(() => {
    let startX = 0;
    let startY = 0;
    let tracking = false;
    let allowPanX = false;

    const reset = () => {
      if (window.scrollX !== 0) {
        window.scrollTo({ left: 0, top: window.scrollY, behavior: "instant" as ScrollBehavior });
      }
    };

    const onTouchStart = (event: TouchEvent) => {
      allowPanX = Boolean(
        (event.target as Element | null)?.closest(
          '[data-pan-x], .overflow-x-auto, .no-scrollbar-x',
        ),
      );
      if (event.touches.length !== 1) {
        tracking = false;
        return;
      }
      startX = event.touches[0].clientX;
      startY = event.touches[0].clientY;
      tracking = true;
    };

    const onTouchMove = (event: TouchEvent) => {
      // Deux doigts ou plus : on refuse le zoom par pincement.
      if (event.touches.length > 1) {
        if (event.cancelable) event.preventDefault();
        return;
      }
      if (!tracking || allowPanX) return;
      const dx = event.touches[0].clientX - startX;
      const dy = event.touches[0].clientY - startY;
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) && event.cancelable) {
        event.preventDefault();
      }
    };

    const onTouchEnd = () => {
      tracking = false;
      allowPanX = false;
      reset();
    };

    // Safari iOS : les événements « gesture » sont la porte d'entrée du zoom.
    const blockGesture = (event: Event) => event.preventDefault();

    window.addEventListener("scroll", reset, { passive: true });
    document.addEventListener("touchstart", onTouchStart, { passive: true });
    document.addEventListener("touchmove", onTouchMove, { passive: false });
    document.addEventListener("touchend", onTouchEnd, { passive: true });
    document.addEventListener("touchcancel", onTouchEnd, { passive: true });
    document.addEventListener("gesturestart", blockGesture, { passive: false });
    document.addEventListener("gesturechange", blockGesture, { passive: false });

    // Après le premier rendu : lire scrollX au montage forcerait un reflow
    // avant même que la page ne soit peinte.
    const frame = window.requestAnimationFrame(reset);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", reset);
      document.removeEventListener("touchstart", onTouchStart);
      document.removeEventListener("touchmove", onTouchMove);
      document.removeEventListener("touchend", onTouchEnd);
      document.removeEventListener("touchcancel", onTouchEnd);
      document.removeEventListener("gesturestart", blockGesture);
      document.removeEventListener("gesturechange", blockGesture);
    };
  }, []);
}

/** Permet de parcourir le menu avec un geste de glissement, comme une poignée. */
function useDragScroll<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const drag = useRef({
    active: false,
    pointerId: -1,
    startY: 0,
    startScrollTop: 0,
  });
  const [dragging, setDragging] = useState(false);

  const onPointerDown = (event: PointerEvent<T>) => {
    // Sur mobile, on laisse le navigateur gérer le scroll tactile natif.
    if (event.pointerType === "touch") return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const element = ref.current;
    if (!element) return;

    drag.current = {
      active: true,
      pointerId: event.pointerId,
      startY: event.clientY,
      startScrollTop: element.scrollTop,
    };
  };

  const onPointerMove = (event: PointerEvent<T>) => {
    const element = ref.current;
    const state = drag.current;
    if (!element || !state.active || state.pointerId !== event.pointerId) return;

    const delta = event.clientY - state.startY;
    if (Math.abs(delta) <= 4) return;

    if (!element.hasPointerCapture?.(event.pointerId)) {
      element.setPointerCapture?.(event.pointerId);
    }
    setDragging(true);
    element.scrollTop = state.startScrollTop - delta;
    event.preventDefault();
  };

  const endDrag = (event: PointerEvent<T>) => {
    const element = ref.current;
    const state = drag.current;
    if (!element || !state.active || state.pointerId !== event.pointerId) return;

    if (element.hasPointerCapture?.(event.pointerId)) {
      element.releasePointerCapture(event.pointerId);
    }
    state.active = false;
    setDragging(false);
  };

  return {
    ref,
    dragging,
    onPointerDown,
    onPointerMove,
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
  };
}

/**
 * Effet « icônes iOS » du menu mobile : dès qu'un doigt touche la liste, la
 * tuile sous le doigt s'illumine, puis suit le mouvement. Le défilement reste
 * natif (écouteurs passifs), on ne fait que changer l'état visuel.
 */
function useIosIconPress() {
  const [pressedTo, setPressedTo] = useState<string | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  const bindNav = useCallback((node: HTMLElement | null) => {
    cleanupRef.current?.();
    cleanupRef.current = null;
    if (!node) return;

    let last: string | null = null;
    const update = (x: number, y: number) => {
      const hit = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-nav-to]");
      const next = hit && node.contains(hit) ? (hit.dataset.navTo ?? null) : null;
      if (next === last) return;
      last = next;
      setPressedTo(next);
    };
    const clear = () => {
      last = null;
      setPressedTo(null);
    };
    const onStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (touch) update(touch.clientX, touch.clientY);
    };
    const onMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (touch) update(touch.clientX, touch.clientY);
    };

    node.addEventListener("touchstart", onStart, { passive: true });
    node.addEventListener("touchmove", onMove, { passive: true });
    node.addEventListener("touchend", clear, { passive: true });
    node.addEventListener("touchcancel", clear, { passive: true });

    cleanupRef.current = () => {
      node.removeEventListener("touchstart", onStart);
      node.removeEventListener("touchmove", onMove);
      node.removeEventListener("touchend", clear);
      node.removeEventListener("touchcancel", clear);
    };
  }, []);

  useEffect(() => () => cleanupRef.current?.(), []);

  return { bindNav, pressedTo };
}

function SidebarLink({
  item,
  collapsed,
  step,
  pressed,
  onSelect,
}: {
  item: NavItem;
  collapsed: boolean;
  /** Position dans le menu : sert au décalage de l'animation mobile. */
  step: number;
  /** Vrai quand le doigt survole cette tuile dans le menu mobile. */
  pressed?: boolean;
  onSelect?: () => void;
}) {
  const accent = ACCENTS[item.accent];

  return (
    <NavLink
      to={item.to}
      end={item.end}
      title={collapsed ? item.label : undefined}
      aria-label={item.label}
      data-nav-to={item.to}
      onClick={onSelect}
      style={{ "--nav-step": Math.min(step, 5) } as CSSProperties}
      className={({ isActive }) =>
        cn(
          "sidebar-link font-nav group relative flex items-center rounded-2xl text-base font-semibold tracking-[-0.01em] transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 lg:text-[13.5px]",
          collapsed ? "justify-center px-0 py-2" : "gap-3 px-2.5 py-1.5 lg:py-2",
          isActive
            ? collapsed
              ? "bg-white/15 text-white"
              : "bg-white text-brand-700 shadow-[0_14px_30px_-18px_rgba(0,0,0,0.75)]"
            : "text-white/80 hover:bg-white/10 hover:text-white",
          pressed && "is-pressed",
        )
      }
    >
      {({ isActive }) => (
        <>
          <span
            style={{
              backgroundColor: isActive ? accent.solid : "rgba(255,255,255,0.94)",
              color: isActive ? "#ffffff" : accent.deep,
              boxShadow: isActive
                ? `0 6px 16px -6px ${accent.glow}`
                : `inset 0 0 0 1px ${accent.ring}`,
            }}
            className={cn(
              "sidebar-icon-tile grid shrink-0 place-items-center rounded-2xl lg:rounded-xl transition-all duration-200",
              collapsed ? "h-9 w-9" : "h-10 w-10 lg:h-8 lg:w-8",
              !isActive && "group-hover:scale-105 group-hover:brightness-125",
            )}
          >
            <item.icon size={19} strokeWidth={isActive ? 2.6 : 2.1} />
          </span>
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              <ChevronRight
                size={16}
                className={cn(
                  "shrink-0 transition-all duration-200",
                  isActive
                    ? "text-brand-600/60"
                    : "-translate-x-1 text-white/0 group-hover:translate-x-0 group-hover:text-white/60",
                )}
              />
            </>
          )}
        </>
      )}
    </NavLink>
  );
}

function Sidebar({
  collapsed,
  onToggle,
  open,
  onClose,
  closeButtonRef,
}: {
  collapsed: boolean;
  onToggle: () => void;
  open: boolean;
  onClose: () => void;
  closeButtonRef: RefObject<HTMLButtonElement | null>;
}) {
  const { user } = useAuth();
  const isDesktop = useIsDesktop();
  const drawerHidden = !isDesktop && !open;
  const xp = useProgressStore((state) => state.xp);
  const streak = useProgressStore((state) => state.streak);
  const rank = getRank(xp);
  const navDrag = useDragScroll<HTMLElement>();
  const iconPress = useIosIconPress();
  // Sur mobile, le tiroir fermé ne rend pas ses liens : le premier écran reste
  // léger et le menu apparaît dès l'ouverture. Le contenu reste monté le temps
  // de l'animation de fermeture.
  const [contentVisible, setContentVisible] = useState(isDesktop || open);
  const showContent = contentVisible || isDesktop || open;

  useEffect(() => {
    if (isDesktop || open) {
      setContentVisible(true);
      return;
    }
    const timer = window.setTimeout(() => setContentVisible(false), 450);
    return () => window.clearTimeout(timer);
  }, [isDesktop, open]);

  return (
    <aside
      id="app-sidebar"
      aria-label="Menu latéral"
      aria-hidden={drawerHidden || undefined}
      inert={drawerHidden || undefined}
      data-open={open || undefined}
      data-collapsed={collapsed || undefined}
      className={cn(
        "fixed inset-y-0 left-0 z-50 flex flex-col overflow-hidden pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_36px_80px_-40px_rgba(30,16,60,0.9)] will-change-[transform,translate] lg:pt-5",
        "safe-top-mobile",
        SHELL,
        "transition-[width,padding,transform,translate] duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] lg:translate-x-0 lg:shadow-none",
        collapsed ? "w-[84px] px-2.5" : "w-[292px] px-4 lg:w-[272px]",
        open ? "translate-x-0" : "-translate-x-full",
      )}
    >
      {showContent && (
        <>
          <div
            className={cn(
              "relative flex",
              collapsed ? "flex-col items-center gap-3" : "items-center justify-between gap-2",
            )}
          >
        <Logo to="/accueil" compact={collapsed} onDark variant="sidebar" />
        {isDesktop ? (
          <button
            type="button"
            onClick={onToggle}
            aria-label={collapsed ? "Déplier le menu" : "Réduire le menu"}
            title={collapsed ? "Déplier le menu" : "Réduire le menu"}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/10 text-white ring-1 ring-white/20 transition-colors hover:bg-white/20 hover:text-white"
          >
            {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
          </button>
        ) : (
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Fermer le menu"
            title="Fermer le menu"
            className="sidebar-close-button grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-brand-700 shadow-[0_10px_22px_-12px_rgba(0,0,0,0.6)] ring-1 ring-white/70 transition-[transform,background-color] duration-300 hover:rotate-90 hover:bg-amber-50 active:scale-95"
          >
            <X size={21} strokeWidth={2.6} />
          </button>
        )}
      </div>

      <nav
        ref={(node) => {
          navDrag.ref.current = node;
          iconPress.bindNav(node);
        }}
        onPointerDown={navDrag.onPointerDown}
        onPointerMove={navDrag.onPointerMove}
        onPointerUp={navDrag.onPointerUp}
        onPointerCancel={navDrag.onPointerCancel}
        data-dragging={navDrag.dragging || undefined}
        className={cn(
          "sidebar-drag-scroll no-scrollbar relative mt-4 flex-1 space-y-1 overflow-y-auto overflow-x-hidden lg:mt-7",
          navDrag.dragging && "is-dragging",
        )}
        aria-label="Navigation principale — glisse pour parcourir"
      >
        {!collapsed && (
          <p className="sidebar-section-title font-nav flex items-center gap-2 px-3 pb-2">
            <span
              className="sidebar-section-icon"
              style={{ color: "#fde68a", backgroundColor: "rgba(253,230,138,0.18)", borderColor: "rgba(253,230,138,0.35)" }}
            >
              <Lightbulb size={13} />
            </span>
            <span>Apprendre</span>
            <span className="h-px flex-1 bg-white/20" />
          </p>
        )}
        <div className="sidebar-nav-group">
          {primaryNav.map((item, index) => (
            <SidebarLink
              key={item.to}
              item={item}
              collapsed={collapsed}
              step={index}
              pressed={iconPress.pressedTo === item.to}
              onSelect={onClose}
            />
          ))}
        </div>

        {!collapsed && (
          <p className="sidebar-section-title font-nav flex items-center gap-2 px-3 pb-2 pt-4 lg:pt-5">
            <span
              className="sidebar-section-icon"
              style={{ color: "#ccfbf1", backgroundColor: "rgba(204,251,241,0.18)", borderColor: "rgba(204,251,241,0.35)" }}
            >
              <Dumbbell size={13} />
            </span>
            <span>Entraînement</span>
            <span className="h-px flex-1 bg-white/20" />
          </p>
        )}
        {collapsed && <div className="mx-auto my-2 h-px w-8 bg-white/15" />}
        <div className="sidebar-nav-group">
          {trainingNav.map((item, index) => (
            <SidebarLink
              key={item.to}
              item={item}
              collapsed={collapsed}
              step={index}
              pressed={iconPress.pressedTo === item.to}
              onSelect={onClose}
            />
          ))}
        </div>
      </nav>

      <div className="relative mt-3 space-y-1">
        <div className="my-2 h-px bg-white/15" />

        <Link
          to={user ? "/profile" : "/auth"}
          title={user ? "Mon profil" : "Se connecter"}
          onClick={onClose}
          className={cn(
            "group flex items-center rounded-2xl ring-1 ring-transparent transition-all duration-200 hover:bg-white/10 hover:ring-white/15 active:scale-[0.99]",
            collapsed ? "justify-center p-1.5" : "gap-3 p-2.5",
          )}
        >
          <UserAvatar user={user} size={collapsed ? 38 : 40} onDark />
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1">
                <span className="font-nav block truncate text-[14px] font-semibold text-white lg:text-[13px]">
                  {user ? user.name || user.email.split("@")[0] : "Mon compte"}
                </span>
                <span className="font-nav block truncate text-[12px] font-normal text-white/70 lg:text-[11px] lg:text-white/60">
                  {user ? `${rank.label} · ${streak} j de série` : "Se connecter ou s'inscrire"}
                </span>
              </span>
              <ChevronRight
                size={18}
                className="shrink-0 text-white/55 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-white"
              />
            </>
          )}
        </Link>
          </div>
        </>
      )}
    </aside>
  );
}

function useScrolled() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    let frame = 0;

    // Hystérésis : on compacte après 64 px, on redéploie seulement sous 12 px.
    // Sans ce seuil, le changement de hauteur du header pouvait faire osciller
    // le scroll et donner une impression de vibration sur iOS.
    const evaluate = () => {
      frame = 0;
      const y = window.scrollY;
      setScrolled((previous) => (previous ? y > 12 : y > 64));
    };

    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(evaluate);
    };

    evaluate();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return scrolled;
}

function DesktopTopBar({ scrolled, showBack }: { scrolled: boolean; showBack: boolean }) {
  const xp = useProgressStore((state) => state.xp);
  const streak = useProgressStore((state) => state.streak);
  const lessons = useProgressStore((state) => state.lessons);
  const completed = completedCount(lessons);
  const overall = percent(completed, TOTAL_UNITS);

  return (
    <div className="sticky top-0 z-30 hidden lg:block">
      <div className="mx-auto w-full max-w-6xl px-4 pt-3 sm:px-6 lg:px-9">
        <div
          className={cn(
            "flex h-16 items-center gap-2.5 rounded-[26px] px-3 ring-1 ring-white/15 transition-shadow duration-300",
            SHELL,
            scrolled
              ? "shadow-[0_16px_34px_-22px_rgba(59,24,120,0.85)]"
              : "shadow-[0_22px_48px_-28px_rgba(59,24,120,0.9)]",
          )}
        >
          {showBack && <BackButton showLabel className="mr-0.5" />}

          {/* Recherche intégrée : on tape directement, les résultats s'affichent dessous. */}
          <QuickSearch className={cn("w-full", showBack ? "max-w-[280px]" : "max-w-[320px]")} />

          <div className="ml-auto flex items-center gap-1.5">
            <HeaderStat
              icon={<MaterialIcon name="diamond" size={15} filled />}
              tone="violet"
              label="Points"
              value={`${formatNumber(xp)} XP`}
              title={`${formatNumber(xp)} points d'expérience`}
              to="/progress"
            />

            <HeaderStat
              icon={<MaterialIcon name="local_fire_department" size={16} filled />}
              tone="amber"
              label="Série"
              value={`${streak} ${plural(streak, "jour", "jours")}`}
              title={`Série de ${streak} ${plural(streak, "jour", "jours")}`}
              to="/progress"
            />

            <Link
              to="/progress"
              title={`Parcours : ${completed} leçons terminées sur ${TOTAL_UNITS}`}
              aria-label={`Parcours : ${completed} leçons terminées sur ${TOTAL_UNITS}`}
              className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15 transition-colors hover:bg-white/20"
            >
              <ProgressRing
                value={overall}
                size={34}
                stroke={4}
                trackClassName="stroke-white/25"
                barClassName="stroke-emerald-300"
                label="Progression du parcours"
              >
                <span className="text-[8.5px] font-extrabold text-white">{overall}%</span>
              </ProgressRing>
            </Link>

            <div className="ml-1">
              <UserMenu showIdentity onDark />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Signale une coupure réseau sans bloquer l'apprentissage hors ligne. */
function useOnlineStatus() {
  const [online, setOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  return online;
}

function OfflineBanner() {
  const online = useOnlineStatus();
  if (online) return null;

  return (
    <div
      role="status"
      className="animate-rise fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-start gap-2.5 rounded-2xl bg-[#1c0b45] px-4 py-3 text-white shadow-[0_24px_50px_-20px_rgba(10,5,30,0.9)] ring-1 ring-white/15"
    >
      <WifiOff size={17} className="mt-0.5 shrink-0 text-amber-200" />
      <p className="text-[12px] font-semibold leading-5 text-white/85">
        <span className="font-extrabold text-white">Mode hors ligne.</span> Ta progression reste
        enregistrée sur cet appareil.
      </p>
    </div>
  );
}

function MobileHeader({
  onOpenMenu,
  open,
  scrolled,
  showBack,
  menuButtonRef,
}: {
  onOpenMenu: () => void;
  open: boolean;
  scrolled: boolean;
  showBack: boolean;
  menuButtonRef: RefObject<HTMLButtonElement | null>;
}) {
  const xp = useProgressStore((state) => state.xp);
  const streak = useProgressStore((state) => state.streak);

  return (
    <div className="mobile-header-spacer sticky top-0 z-30 lg:hidden">
      <header className="safe-top-mobile absolute inset-x-0 top-0 px-4 before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-[env(safe-area-inset-top)] before:bg-[#7428ff] before:content-['']">
      <div
        className={cn(
          "rounded-[24px] px-2.5 ring-1 ring-white/15 transition-[padding,box-shadow] duration-300 ease-out",
          scrolled
            ? "py-1.5 shadow-[0_12px_28px_-20px_rgba(59,24,120,0.9)]"
            : "py-2 shadow-[0_18px_40px_-22px_rgba(59,24,120,0.9)]",
          SHELL,
        )}
      >
        <div className={cn("flex items-center gap-2 transition-[height] duration-300 ease-out", scrolled ? "h-10" : "h-12")}>
          <button
            ref={menuButtonRef}
            type="button"
            onClick={onOpenMenu}
            aria-label="Ouvrir le menu"
            title="Ouvrir le menu"
            aria-controls="app-sidebar"
            aria-expanded={open}
            className="menu-trigger grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-brand-700 ring-1 ring-white/60"
          >
            <svg
              className="menu-glyph"
              viewBox="0 0 24 24"
              width="21"
              height="21"
              aria-hidden="true"
              fill="none"
            >
              <rect x="3" y="3" width="7.4" height="7.4" rx="2.4" fill="currentColor" />
              <rect x="13.6" y="3" width="7.4" height="7.4" rx="2.4" fill="currentColor" opacity="0.55" />
              <rect x="3" y="13.6" width="7.4" height="7.4" rx="2.4" fill="currentColor" opacity="0.55" />
              <path
                d="M17.3 12.9l1.12 2.38 2.38 1.12-2.38 1.12-1.12 2.38-1.12-2.38-2.38-1.12 2.38-1.12z"
                fill="currentColor"
              />
            </svg>
          </button>

          {showBack && <BackButton />}

          <Logo to="/accueil" onDark variant="mobile" className="min-w-0" />

          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            <UserMenu onDark />
          </div>
        </div>

        <div
          aria-hidden={scrolled}
          inert={scrolled}
          className={cn(
            "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
            scrolled ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100",
          )}
        >
          <div className="overflow-hidden">
            <div className="flex h-11 items-center gap-1.5">
              <QuickSearch variant="mobile" className="min-w-0 flex-1" />

              <HeaderStat
                compact
                icon={<MaterialIcon name="local_fire_department" size={14} filled />}
                tone="amber"
                label="Série"
                value={`${streak} j`}
                title={`Série de ${streak} ${plural(streak, "jour", "jours")}`}
                to="/progress"
              />

              <HeaderStat
                compact
                icon={<MaterialIcon name="diamond" size={13} filled />}
                tone="violet"
                label="Points"
                content={
                  <>
                    {formatNumber(xp)}
                    <span className="hidden min-[380px]:inline"> XP</span>
                  </>
                }
                title={`${formatNumber(xp)} points d'expérience`}
                to="/progress"
              />
            </div>
          </div>
        </div>
      </div>
      </header>
    </div>
  );
}

function SiteFooter({ collapsed }: { collapsed: boolean }) {
  const stats = [
    { value: TOTAL_UNITS, label: "leçons" },
    { value: TOTAL_QUESTIONS, label: "exercices" },
    { value: TOTAL_PHRASES, label: "expressions" },
  ];

  return (
    <footer
      className={cn(
        "relative overflow-hidden text-white transition-[padding] duration-300",
        SHELL_DEEP,
        collapsed ? "lg:pl-[84px]" : "lg:pl-[272px]",
      )}
    >
      <div className="relative mx-auto max-w-6xl px-4 pb-14 pt-11 sm:px-6 lg:px-9 lg:pb-12">
        <div className="grid gap-10 lg:grid-cols-[1.1fr_1.35fr] lg:gap-14">
          <div>
            <Logo to="/accueil" onDark />
            <p className="mt-3 max-w-sm text-[12.5px] font-medium leading-6 text-indigo-100/70">
              Cinq minutes par jour pour parler anglais avec assurance. Des leçons courtes,
              des exercices variés et un suivi clair de ta progression.
            </p>

            <section className="relative mt-5 w-full max-w-sm overflow-hidden rounded-[28px] border border-white/12 bg-[#35106f] p-4 shadow-[0_28px_60px_-34px_rgba(0,0,0,0.85)] sm:p-5">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-[radial-gradient(circle_at_center,rgba(124,45,255,0.32),transparent_70%)]"
              />
              <div className="relative flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/10 text-amber-200 ring-1 ring-white/15">
                  <MaterialIcon name="person_add" size={19} />
                </span>
                <div className="min-w-0 pt-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-300" />
                    <p className="font-nav text-[9px] font-extrabold uppercase tracking-[0.16em] text-amber-200 sm:text-[9.5px]">
                      Gratuit · sans carte bancaire
                    </p>
                  </div>
                  <h2 className="font-display mt-2 text-[20px] font-extrabold leading-[1.12] tracking-[-0.025em] text-white sm:text-[21px]">
                    Ton compte t'attend.
                    <span className="mt-0.5 block text-amber-200">Commence en 30 secondes.</span>
                  </h2>
                </div>
              </div>

              <div className="relative mt-4 grid gap-2">
                <Link
                  to="/auth?mode=signup"
                  className="group flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl bg-white px-3.5 py-2.5 text-[#35106f] shadow-[0_16px_32px_-20px_rgba(0,0,0,0.8)] ring-1 ring-white/75 transition-all duration-200 hover:-translate-y-0.5 hover:bg-amber-50 hover:shadow-lg focus-visible:ring-4 focus-visible:ring-amber-300/50 active:translate-y-0 sm:px-4"
                >
                  <span className="font-nav min-w-0 flex-1 text-left text-[12.5px] font-extrabold leading-tight sm:text-[13px]">
                    Créer mon compte gratuit
                  </span>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-700 text-white transition-transform duration-200 group-hover:translate-x-0.5 group-hover:bg-brand-600">
                    <MaterialIcon name="arrow_forward" size={19} />
                  </span>
                </Link>

                <Link
                  to="/practice"
                  className="group flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border border-white/20 bg-white/10 px-4 py-2 text-white transition-all duration-200 hover:-translate-y-0.5 hover:border-white/35 hover:bg-white/15 focus-visible:ring-4 focus-visible:ring-white/30 active:translate-y-0"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/10 text-amber-200 ring-1 ring-white/10">
                      <MaterialIcon name="fitness_center" size={17} />
                    </span>
                    <span className="font-nav truncate text-left text-[12px] font-extrabold sm:text-[12.5px]">
                      Réviser maintenant
                    </span>
                  </span>
                  <MaterialIcon
                    name="arrow_forward"
                    size={16}
                    className="text-white/65 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-white"
                  />
                </Link>
              </div>

              <p className="relative mt-3 inline-flex w-full items-center justify-center gap-1.5 text-center text-[9.5px] font-semibold text-indigo-100/65">
                <MaterialIcon name="verified_user" size={13} />
                Progression sauvegardée · mode invité inclus
              </p>
            </section>

            <dl className="mt-6 grid max-w-sm grid-cols-3 gap-2">
              {stats.map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl bg-white/10 px-3 py-2.5 ring-1 ring-white/10"
                >
                  <dt className="sr-only">{stat.label}</dt>
                  <dd className="text-[15px] font-extrabold leading-none tabular-nums">
                    {formatNumber(stat.value)}
                  </dd>
                  <dd className="mt-1 text-[9.5px] font-bold uppercase tracking-[0.1em] text-indigo-100/75">
                    {stat.label}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="grid grid-cols-3 gap-x-3 gap-y-7 sm:gap-x-8">
            {footerNav.map((group) => (
              <div key={group.title}>
                <p className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-indigo-200/75 sm:text-[10px] sm:tracking-[0.16em]">
                  {group.title}
                </p>
                <ul className="mt-2.5 space-y-2 sm:mt-3 sm:space-y-2.5">
                  {group.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        to={link.to}
                        className="inline-flex min-h-11 min-w-11 items-center text-[11.5px] font-semibold leading-tight text-indigo-100/70 transition-colors hover:text-white sm:min-h-0 sm:py-0.5 sm:text-[12.5px]"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-[11.5px] font-semibold text-indigo-100/75">
            <span className="grid h-6 w-6 place-items-center rounded-lg bg-white/10 ring-1 ring-white/10">
              <MaterialIcon name="public" size={14} />
            </span>
            Français (France)
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-semibold text-indigo-100/70">
            <span>© 2026 ANGLO CLUB</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

/**
 * Verrouille complètement le défilement du document quand le tiroir est ouvert.
 * `overflow: hidden` seul ne suffit pas sur iOS et sur Chrome Android quand
 * `html` a déjà un axe `clip` : on fige donc `body` à la position courante,
 * puis on la restaure à la fermeture (sans saut visuel).
 */
function useScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;

    const scrollY = window.scrollY;
    const html = document.documentElement;
    const body = document.body;
    const previous = {
      htmlOverflow: html.style.overflow,
      htmlOverscroll: html.style.overscrollBehavior,
      bodyOverflow: body.style.overflow,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width,
      bodyPaddingRight: body.style.paddingRight,
    };

    // Compense la barre de défilement pour éviter un décalage horizontal.
    const scrollbar = window.innerWidth - html.clientWidth;
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;

    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    body.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";

    return () => {
      html.style.overflow = previous.htmlOverflow;
      html.style.overscrollBehavior = previous.htmlOverscroll;
      body.style.overflow = previous.bodyOverflow;
      body.style.position = previous.bodyPosition;
      body.style.top = previous.bodyTop;
      body.style.left = previous.bodyLeft;
      body.style.right = previous.bodyRight;
      body.style.width = previous.bodyWidth;
      body.style.paddingRight = previous.bodyPaddingRight;
      window.scrollTo(0, scrollY);
    };
  }, [locked]);
}

export function AppShell() {
  const { pathname } = useLocation();
  const scrolled = useScrolled();
  const isDesktop = useIsDesktop();
  useHorizontalLock();
  const [mobileOpen, setMobileOpen] = useState(false);
  useScrollLock(mobileOpen && !isDesktop);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(SIDEBAR_KEY) === "collapsed";
  });

  useEffect(() => {
    window.localStorage.setItem(SIDEBAR_KEY, collapsed ? "collapsed" : "expanded");
  }, [collapsed]);

  // Le menu mobile se referme à chaque changement de page.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Le menu se referme aussi si la fenêtre repasse en grand écran.
  useEffect(() => {
    if (isDesktop) setMobileOpen(false);
  }, [isDesktop]);

  // Verrouille le fond, déplace le focus dans le tiroir et le garde dedans.
  useEffect(() => {
    if (!mobileOpen || isDesktop) return;

    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const sidebar = document.getElementById("app-sidebar");
    const focusables = sidebar
      ? Array.from(
          sidebar.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        )
      : [];
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const focusTimer = window.requestAnimationFrame(() => closeButtonRef.current?.focus());

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileOpen(false);
        return;
      }
      if (event.key !== "Tab" || !focusables.length) return;
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !sidebar?.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !sidebar?.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.cancelAnimationFrame(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
      const target =
        previousFocus && previousFocus.isConnected ? previousFocus : menuButtonRef.current;
      target?.focus();
    };
  }, [mobileOpen, isDesktop]);

  // Ctrl/Cmd + K : place le curseur dans la recherche (mobile ; sur ordinateur, « / » suffit).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
      if (window.matchMedia("(min-width: 1024px)").matches) return;
      event.preventDefault();
      setMobileOpen(false);
      const input = document.querySelector<HTMLInputElement>(
        'header input[type="search"]',
      );
      input?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      {/* iOS 26+ (Liquid Glass) floute le haut des web apps installées. WebKit
          retire cet effet dès qu'une barre fixe opaque, pleine largeur, couvre
          le bord supérieur. Cette bande est donc un vrai élément fixe (et non
          un pseudo-élément) avec une couleur unie, alignée sur le header. */}
      <div aria-hidden="true" className="ios-top-blur-shield" />

      <div className="min-h-dvh overflow-x-clip">
      <ScrollToTop />

      <div
        aria-hidden="true"
        onClick={() => setMobileOpen(false)}
        className={cn(
          "fixed inset-0 z-40 bg-[#1e1060]/55 transition-opacity duration-300 ease-out lg:hidden",
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed((value) => !value)}
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        closeButtonRef={closeButtonRef}
      />
      <MobileHeader
        onOpenMenu={() => setMobileOpen(true)}
        open={mobileOpen}
        scrolled={scrolled}
        showBack={pathname !== "/accueil"}
        menuButtonRef={menuButtonRef}
      />
      <main
        className={cn(
          "notebook-canvas relative transition-[padding] duration-300",
          collapsed
            ? "notebook-canvas--collapsed lg:pl-[84px]"
            : "notebook-canvas--expanded lg:pl-[272px]",
        )}
      >
        <DesktopTopBar scrolled={scrolled} showBack={pathname !== "/accueil"} />
        <div
          key={pathname}
          className="route-stage animate-page-in mx-auto w-full max-w-6xl px-4 pb-10 pt-5 sm:px-6 lg:px-9 lg:pb-12 lg:pt-6"
        >
          <GuestBanner />
          <div className="page-motion-root">
            <Outlet />
          </div>
        </div>
      </main>
      <SiteFooter collapsed={collapsed} />
      <OfflineBanner />
      </div>
    </>
  );
}

export function FocusShell({ children }: { children: React.ReactNode }) {
  useHorizontalLock();
  return (
    <>
      <div className="animate-page-in mx-auto min-h-dvh w-full max-w-4xl px-4 pb-10 pt-4 sm:px-6 sm:pt-6">
        {children}
      </div>
      <OfflineBanner />
    </>
  );
}
