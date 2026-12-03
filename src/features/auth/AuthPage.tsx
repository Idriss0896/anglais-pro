import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Cloud,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  Lock,
  Mail,
  ShieldCheck,
  UserRound,
  WifiOff,
} from "@/lib/icons";
import { useAuth } from "@/auth/AuthProvider";
import { Logo } from "@/components/Logo";
import { markEnteredApp } from "@/lib/entry";
import { ApiError, forgotPasswordRequest, googleStartUrl } from "@/lib/api";
import { TOTAL_PHRASES, TOTAL_QUESTIONS, TOTAL_UNITS } from "@/data/overview";
import { cn, formatNumber } from "@/lib/utils";

type Mode = "login" | "signup" | "forgot";

const googleErrors: Record<string, string> = {
  google_unavailable:
    "La connexion Google n'est pas encore configurée. Utilise ton email en attendant.",
  google_state: "La session Google a expiré. Réessaie.",
  google_token: "Google n'a pas pu valider la connexion. Réessaie.",
  google_profile: "Impossible de lire ton profil Google. Réessaie.",
  google_email: "Ton adresse Google n'est pas vérifiée.",
  google_failed: "La connexion Google a échoué. Réessaie ou utilise ton email.",
};

const strengthLabels = ["Trop court", "Faible", "Correct", "Solide"];
const strengthColors = ["bg-slate-200", "bg-rose-400", "bg-amber-400", "bg-emerald-500"];
const strengthText = ["text-slate-400", "text-rose-strong", "text-amber-strong", "text-emerald-strong"];

function passwordScore(value: string) {
  if (value.length < 8) return 0;
  const criteria =
    Number(value.length >= 12) +
    Number(/[a-z]/.test(value) && /[A-Z]/.test(value)) +
    Number(/\d/.test(value)) +
    Number(/[^A-Za-z0-9]/.test(value));
  if (criteria >= 4) return 3;
  if (criteria >= 2) return 2;
  return 1;
}

function GoogleMark({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65Z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59A14.5 14.5 0 0 1 9.77 24c0-1.6.27-3.14.76-4.59l-7.98-6.19A23.94 23.94 0 0 0 0 24c0 3.87.93 7.52 2.56 10.78l7.97-6.19Z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"
      />
    </svg>
  );
}

function Field({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof Mail;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-slate-500">
        {label}
      </span>
      <span className="relative flex items-center">
        <Icon size={17} className="pointer-events-none absolute left-3.5 text-slate-400" />
        {children}
      </span>
    </label>
  );
}

const inputClass =
  "h-12 w-full rounded-2xl bg-surface-soft pl-10 pr-3.5 text-[13.5px] font-semibold text-ink outline-none ring-1 ring-line transition placeholder:font-medium placeholder:text-slate-400 focus:bg-surface focus:ring-2 focus:ring-brand-400";

export function AuthPage() {
  const { user, apiReady, googleEnabled, login, signup } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialMode: Mode =
    searchParams.get("mode") === "signup"
      ? "signup"
      : searchParams.get("mode") === "forgot"
        ? "forgot"
        : "login";
  const [mode, setMode] = useState<Mode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [devLink, setDevLink] = useState<string | null>(null);
  // Après une inscription, on passe par le profil pour personnaliser le compte.
  // Une connexion classique ramène directement à l'accueil personnalisé.
  const destination = useRef("/accueil");

  const oauthError = searchParams.get("error");
  const resetDone = searchParams.get("reset") === "1";
  const message = useMemo(() => {
    if (error) return error;
    if (oauthError) return googleErrors[oauthError] ?? "La connexion a échoué.";
    return null;
  }, [error, oauthError]);

  const score = passwordScore(password);

  useEffect(() => {
    if (user && !pending) {
      navigate(destination.current, { replace: true });
    }
  }, [user, pending, navigate]);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setSent(false);
    setDevLink(null);
    setSearchParams(
      next === "signup" ? { mode: "signup" } : next === "forgot" ? { mode: "forgot" } : {},
      { replace: true },
    );
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!apiReady) {
      setError("Le service de compte n'est pas disponible sur cette adresse.");
      return;
    }
    if (!email.includes("@")) {
      setError("Saisis une adresse email valide.");
      return;
    }

    if (mode === "forgot") {
      setPending(true);
      try {
        const result = await forgotPasswordRequest(email);
        if (result.method === "code" && !result.devUrl) {
          // Le code à 6 chiffres est saisi sur la page de réinitialisation.
          navigate(`/reset-password?email=${encodeURIComponent(email)}`);
          return;
        }
        setSent(true);
        setDevLink(result.devUrl ?? null);
      } catch (caught) {
        setError(
          caught instanceof ApiError
            ? caught.message
            : "Une erreur est survenue. Réessaie dans un instant.",
        );
      } finally {
        setPending(false);
      }
      return;
    }

    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    setPending(true);
    try {
      if (mode === "signup") {
        destination.current = "/profile?welcome=1";
        await signup(email, password, name);
      } else {
        destination.current = "/accueil";
        await login(email, password);
      }
      navigate(destination.current, { replace: true });
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Une erreur est survenue. Réessaie dans un instant.",
      );
    } finally {
      setPending(false);
    }
  }

  const isForgot = mode === "forgot";
  const title = isForgot
    ? "Mot de passe oublié"
    : mode === "login"
      ? "Content de te revoir"
      : "Crée ton compte";
  const subtitle = isForgot
    ? "Indique ton adresse : nous t'envoyons un code pour choisir un nouveau mot de passe."
    : mode === "login"
      ? "Retrouve ta progression, ta série et tes expressions favorites."
      : "Ta progression actuelle sera automatiquement rattachée à ton compte.";

  return (
    <div className="relative min-h-dvh overflow-hidden bg-[#0a0820] px-4 py-5 text-white sm:px-6 lg:py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 -top-24 h-[420px] w-[420px] rounded-full bg-brand-500/40 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-0 h-[380px] w-[380px] rounded-full bg-sky-400/25 blur-3xl"
      />

      <div className="relative mx-auto w-full max-w-5xl">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/"
            onClick={() => markEnteredApp()}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white/10 px-3.5 text-[11.5px] font-extrabold text-indigo-100 ring-1 ring-white/15 transition hover:-translate-y-0.5 hover:bg-white/15 hover:text-white"
          >
            <ArrowLeft size={14} />
            Continuer sans compte
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-emerald-200 ring-1 ring-emerald-300/25">
            <Check size={11} strokeWidth={3} />
            Gratuit
          </span>
        </div>

        <div className="mt-6 space-y-1 lg:hidden">
          <Logo onDark />
          <h1 className="pt-4 text-[29px] font-extrabold leading-[1.08] tracking-[-0.03em]">
            {title}
          </h1>
          <p className="text-[12.5px] font-medium leading-5 text-indigo-100/65">{subtitle}</p>
        </div>

        <div className="mt-5 grid overflow-hidden rounded-[34px] bg-surface shadow-[0_50px_120px_-45px_rgba(0,0,0,0.9)] ring-1 ring-white/10 lg:mt-6 lg:grid-cols-[1.02fr_1fr]">
          <section className="relative hidden overflow-hidden bg-[#2a2470] p-8 text-white lg:flex lg:flex-col lg:p-10">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 pattern-dots opacity-25" />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/15 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-sky-400/25 blur-3xl"
            />

            <div className="relative flex flex-col">
              <Logo onDark />
              <h2 className="mt-10 max-w-[16ch] text-[34px] font-extrabold leading-[1.06] tracking-[-0.035em]">
                Ton anglais avance, même quand tu changes d'appareil.
              </h2>
              <p className="mt-4 max-w-sm text-[13.5px] font-medium leading-6 text-indigo-100/75">
                Commence en invité, crée ton compte quand tu veux : XP, cœurs, série et leçons
                terminées sont conservés.
              </p>

              <ul className="mt-8 space-y-3">
                {[
                  "Progression synchronisée sur tous tes appareils",
                  "Ta photo et ton prénom sur ton espace",
                  "Connexion par email ou avec Google",
                ].map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-[12.5px] font-bold text-white/85"
                  >
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-300/30">
                      <Check size={12} strokeWidth={3} />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>

              <dl className="mt-8 grid grid-cols-3 gap-2">
                {[
                  { value: TOTAL_UNITS, label: "leçons" },
                  { value: TOTAL_QUESTIONS, label: "exercices" },
                  { value: TOTAL_PHRASES, label: "expressions" },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl bg-white/10 px-3 py-2.5 ring-1 ring-white/15"
                  >
                    <dt className="sr-only">{stat.label}</dt>
                    <dd className="text-[16px] font-extrabold leading-none tabular-nums">
                      {formatNumber(stat.value)}
                    </dd>
                    <dd className="mt-1 text-[9.5px] font-bold uppercase tracking-[0.1em] text-indigo-100/55">
                      {stat.label}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="relative mt-8 flex items-center gap-2 rounded-2xl bg-white/10 p-3 text-[11px] font-bold text-indigo-100/75 ring-1 ring-white/10 lg:mt-auto">
              <ShieldCheck size={16} className="shrink-0 text-emerald-300" />
              Mot de passe chiffré, données privées et synchronisées.
            </div>
          </section>

          <section className="p-5 sm:p-7 lg:p-9">
            <div className="hidden lg:block">
              <p className="eyebrow">Ton espace</p>
              <h2 className="mt-1 text-[25px] font-extrabold tracking-[-0.02em] text-ink">
                {title}
              </h2>
              <p className="mt-1.5 text-[12.5px] font-medium leading-5 text-slate-500">
                {subtitle}
              </p>
            </div>

            {isForgot ? (
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-full pr-2 text-[12px] font-extrabold text-brand-strong transition hover:underline"
              >
                <ArrowLeft size={14} />
                Revenir à la connexion
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 lg:mt-5">
                {(["login", "signup"] as Mode[]).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => switchMode(item)}
                    className={cn(
                      "h-11 rounded-xl text-[12.5px] font-extrabold transition-all",
                      mode === item
                        ? "bg-surface text-ink shadow-[0_8px_18px_-10px_rgba(23,22,43,0.4)]"
                        : "text-slate-500 hover:text-ink",
                    )}
                  >
                    {item === "login" ? "Se connecter" : "S'inscrire"}
                  </button>
                ))}
              </div>
            )}

            {resetDone && !message && (
              <div className="mt-4 flex items-start gap-2 rounded-2xl bg-emerald-soft p-3 text-[11.5px] font-semibold leading-5 text-emerald-strong ring-1 ring-emerald-strong/20">
                <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
                Ton mot de passe a bien été modifié. Connecte-toi avec ton nouveau mot de passe.
              </div>
            )}

            {!apiReady && (
              <div className="mt-4 flex items-start gap-2 rounded-2xl bg-amber-soft p-3 text-[11.5px] font-semibold leading-5 text-amber-strong ring-1 ring-amber-strong/20">
                <WifiOff size={16} className="mt-0.5 shrink-0" />
                Les comptes sont momentanément indisponibles ici. Tu peux continuer à apprendre
                sans compte, ta progression reste sur cet appareil.
              </div>
            )}

            {message && (
              <div className="mt-4 flex items-start gap-2 rounded-2xl bg-rose-soft p-3 text-[11.5px] font-semibold leading-5 text-rose-strong ring-1 ring-rose-strong/20">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                {message}
              </div>
            )}

            {isForgot && sent ? (
              <div className="mt-5 rounded-2xl bg-emerald-soft p-4 ring-1 ring-emerald-strong/20">
                <div className="flex items-center gap-2 text-emerald-strong">
                  <CheckCircle2 size={18} className="shrink-0" />
                  <p className="text-[13px] font-extrabold">Vérifie ta boîte mail</p>
                </div>
                <p className="mt-2 text-[11.5px] font-semibold leading-5 text-emerald-strong/90">
                  Si un compte ANGLO CLUB existe avec <strong>{email}</strong>, un email vient de
                  partir. Le lien reste valable 45 minutes. Pense à regarder dans les spams.
                </p>
                {devLink && (
                  <a
                    href={devLink}
                    className="mt-3 inline-flex min-h-11 items-center break-all text-[11.5px] font-extrabold text-brand-700 underline decoration-brand-300 underline-offset-2"
                  >
                    Mode test : ouvrir le lien de réinitialisation
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className="mt-3 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-surface text-[12px] font-extrabold text-ink ring-1 ring-line transition hover:bg-surface-soft"
                >
                  Revenir à la connexion
                  <ArrowRight size={14} />
                </button>
              </div>
            ) : (
            <form onSubmit={onSubmit} className="mt-4 space-y-3.5">
              {mode === "signup" && (
                <Field icon={UserRound} label="Prénom (optionnel)">
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    autoComplete="name"
                    enterKeyHint="next"
                    placeholder="Comment veux-tu être appelé ?"
                    className={inputClass}
                  />
                </Field>
              )}

              <Field icon={Mail} label="Adresse email">
                <input
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  enterKeyHint="next"
                  required
                  placeholder="toi@exemple.com"
                  className={inputClass}
                />
              </Field>

              {!isForgot && (
                <>
                  <Field icon={Lock} label="Mot de passe">
                    <input
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      type={showPassword ? "text" : "password"}
                      autoComplete={mode === "signup" ? "new-password" : "current-password"}
                      enterKeyHint="go"
                      required
                      minLength={8}
                      placeholder="8 caractères minimum"
                      className={cn(inputClass, "pr-11")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                      className="absolute right-2 grid h-11 w-11 place-items-center rounded-xl text-slate-400 transition hover:bg-surface hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </Field>

                  {mode === "login" && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => switchMode("forgot")}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-1 text-[11.5px] font-extrabold text-brand-strong transition hover:underline"
                      >
                        <KeyRound size={13} />
                        Mot de passe oublié ?
                      </button>
                    </div>
                  )}
                </>
              )}

              {mode === "signup" && password.length > 0 && (
                <div className="rounded-2xl bg-surface-soft p-3 ring-1 ring-line">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-slate-500">
                      Robustesse
                    </span>
                    <span className={cn("text-[10.5px] font-extrabold", strengthText[score])}>
                      {strengthLabels[score]}
                    </span>
                  </div>
                  <div className="mt-2 flex gap-1">
                    {[0, 1, 2].map((step) => (
                      <span
                        key={step}
                        className={cn(
                          "h-1.5 flex-1 rounded-full transition-colors duration-300",
                          step <= score && score > 0 ? strengthColors[score] : "bg-slate-200",
                        )}
                      />
                    ))}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={pending || !apiReady}
                className="btn-shine inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand-500 text-[14px] font-extrabold text-white shadow-[0_18px_36px_-18px_rgba(90,69,232,0.95)] transition hover:-translate-y-0.5 disabled:pointer-events-none disabled:opacity-50"
              >
                {pending ? <LoaderCircle size={18} className="animate-spin" /> : null}
                {isForgot ? "Recevoir le code" : mode === "login" ? "Se connecter" : "Créer mon compte"}
                {!pending && <ArrowRight size={16} />}
              </button>
            </form>
            )}

            {!isForgot && (
              <>
                <div className="my-4 flex items-center gap-3">
                  <span className="h-px flex-1 bg-slate-200" />
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
                    ou
                  </span>
                  <span className="h-px flex-1 bg-slate-200" />
                </div>

                {googleEnabled ? (
                  <a
                    href={googleStartUrl()}
                    className="inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl bg-surface text-[13.5px] font-extrabold text-ink ring-1 ring-line transition hover:-translate-y-0.5 hover:bg-surface-soft hover:ring-slate-300"
                  >
                    <GoogleMark />
                    Continuer avec Google
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    title="La connexion Google sera activée très bientôt."
                    className="inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl bg-surface-soft text-[13.5px] font-extrabold text-slate-400 ring-1 ring-line"
                  >
                    <GoogleMark />
                    Google bientôt disponible
                  </button>
                )}

                <Link
                  to="/"
                  onClick={() => markEnteredApp()}
                  className="mt-4 flex min-h-11 items-center justify-center gap-1.5 text-[11.5px] font-bold text-slate-500 transition hover:text-ink"
                >
                  Continuer sans compte
                  <ArrowRight size={13} />
                </Link>
              </>
            )}

            <div className="mt-4 flex items-center justify-center gap-3 border-t border-line pt-3 text-[10px] font-bold text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={12} className="text-emerald-strong" />
                Session sécurisée
              </span>
              <span className="h-3 w-px bg-slate-200" />
              <span className="inline-flex items-center gap-1.5">
                <Cloud size={12} className="text-sky-strong" />
                Synchronisation auto
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
