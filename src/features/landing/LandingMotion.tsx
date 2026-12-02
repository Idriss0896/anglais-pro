import { useEffect, useRef, useState } from "react";

/**
 * Barre de progression de lecture, collée en haut de la page de présentation.
 * Le transform est mis à jour dans une frame d'animation : aucun re-render
 * React pendant le défilement.
 */
export function ScrollProgress() {
  const barRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const progress = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      if (barRef.current) barRef.current.style.transform = `scaleX(${progress})`;
    };

    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div className="landing-progress" aria-hidden="true">
      <span ref={barRef} className="landing-progress__bar" />
    </div>
  );
}

/**
 * Décalage parallaxe du héros : les halos et l'aperçu de leçon glissent à des
 * vitesses différentes pendant que la page défile. Une seule frame par
 * mouvement, et rien du tout si l'utilisateur a coupé les animations.
 */
export function useHeroParallax() {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const shift = Math.min(window.scrollY, element.offsetHeight);
      element.style.setProperty("--hero-shift", shift.toFixed(1));
    };
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return ref;
}

/**
 * Chiffre qui grimpe jusqu'à sa valeur quand il entre dans l'écran.
 */
export function CountUp({ value, duration = 1100 }: { value: number; duration?: number }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    if (
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setDisplay(value);
      return;
    }

    let frame = 0;
    let startedAt = 0;

    const step = (now: number) => {
      if (!startedAt) startedAt = now;
      const ratio = Math.min(1, (now - startedAt) / duration);
      // Même courbe que les apparitions : rapide au début, douce à la fin.
      const eased = 1 - Math.pow(1 - ratio, 3);
      setDisplay(Math.round(value * eased));
      if (ratio < 1) frame = window.requestAnimationFrame(step);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        frame = window.requestAnimationFrame(step);
      },
      { threshold: 0.4 },
    );

    observer.observe(element);
    return () => {
      observer.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [duration, value]);

  return (
    <span ref={ref} className="tabular-nums">
      {display}
    </span>
  );
}

/**
 * Ruban de mots qui glisse en fonction du défilement : un repère visuel fort
 * entre deux sections, sans animation permanente qui consommerait du CPU.
 */
export function ScrollRibbon({ words }: { words: string[] }) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const track = trackRef.current;
    if (!wrapper || !track) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = wrapper.getBoundingClientRect();
      const travelled = window.innerHeight - rect.top;
      const shift = Math.max(-160, Math.min(160, travelled * 0.22));
      track.style.transform = `translate3d(${-shift}px, 0, 0)`;
    };
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const row = [...words, ...words];

  return (
    <div ref={wrapperRef} className="landing-ribbon" aria-hidden="true">
      <div ref={trackRef} className="landing-ribbon__track">
        {row.map((word, index) => (
          <span key={`${word}-${index}`} className="landing-ribbon__word">
            {word}
            <span className="landing-ribbon__dot" />
          </span>
        ))}
      </div>
    </div>
  );
}
