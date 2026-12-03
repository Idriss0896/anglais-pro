import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  Lock,
  Mail,
  ShieldCheck,
} from "@/lib/icons";
import { Logo } from "@/components/Logo";
import { ApiError, resetPasswordRequest } from "@/lib/api";
import { cn } from "@/lib/utils";

const inputClass =
  "h-12 w-full rounded-2xl bg-surface-soft pl-10 pr-12 text-[13.5px] font-semibold text-ink outline-none ring-1 ring-line transition placeholder:font-medium placeholder:text-slate-400 focus:bg-surface focus:ring-2 focus:ring-brand-400";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get("token")?.trim() ?? "";
  const paramEmail = searchParams.get("email")?.trim() ?? "";
  // Sans jeton, un email dans l'URL active le parcours par code à 6 chiffres.
  const codeMode = !token && EMAIL_PATTERN.test(paramEmail);
  const invalidLink = !codeMode && !TOKEN_PATTERN.test(token);

  const [email, setEmail] = useState(paramEmail);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (codeMode && !/^\d{6}$/.test(code.trim())) {
      setError("Saisis le code à 6 chiffres reçu par email.");
      return;
    }
    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (password !== confirm) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }
    setPending(true);
    try {
      if (codeMode) {
        await resetPasswordRequest({ email: email.trim(), code: code.trim(), password });
      } else {
        await resetPasswordRequest({ token, password });
      }
      setDone(true);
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

  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-[#0a0820] px-4 py-8 text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 -top-24 h-[420px] w-[420px] rounded-full bg-brand-500/40 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-0 h-[380px] w-[380px] rounded-full bg-sky-400/25 blur-3xl"
      />

      <main className="relative w-full min-w-0 max-w-md">
        <div className="mb-5 flex items-center justify-between">
          <Logo onDark />
          <Link
            to="/"
            aria-label="Accueil"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white/10 px-3.5 text-[11.5px] font-extrabold text-indigo-100 ring-1 ring-white/15 transition hover:bg-white/15 hover:text-white"
          >
            <ArrowLeft size={14} />
            <span className="hidden min-[360px]:inline">Accueil</span>
          </Link>
        </div>

        <div className="rounded-[30px] bg-surface p-6 text-ink shadow-[0_50px_120px_-45px_rgba(0,0,0,0.9)] ring-1 ring-white/10 sm:p-7">
          {done ? (
            <div className="text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-soft text-emerald-strong">
                <CheckCircle2 size={28} />
              </span>
              <h1 className="mt-4 text-[24px] font-extrabold tracking-[-0.02em]">
                Mot de passe modifié
              </h1>
              <p className="mt-2 text-[12.5px] font-medium leading-6 text-slate-500">
                C'est fait. Toutes les autres sessions ont été déconnectées pour protéger ton
                compte. Connecte-toi avec ton nouveau mot de passe.
              </p>
              <button
                type="button"
                onClick={() => navigate("/auth?reset=1", { replace: true })}
                className="btn-shine mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand-500 text-[14px] font-extrabold text-white shadow-[0_18px_36px_-18px_rgba(90,69,232,0.95)] transition hover:-translate-y-0.5"
              >
                Se connecter
                <ArrowRight size={16} />
              </button>
            </div>
          ) : invalidLink ? (
            <div>
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-soft text-amber-strong">
                <KeyRound size={24} />
              </span>
              <h1 className="mt-4 text-[23px] font-extrabold tracking-[-0.02em]">
                Ce lien n'est pas valide
              </h1>
              <p className="mt-2 text-[12.5px] font-medium leading-6 text-slate-500">
                Il manque le code de réinitialisation. Demande un nouveau code : il reste valable
                10 minutes.
              </p>
              <Link
                to="/auth?mode=forgot"
                className="btn-shine mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand-500 text-[14px] font-extrabold text-white shadow-[0_18px_36px_-18px_rgba(90,69,232,0.95)] transition hover:-translate-y-0.5"
              >
                Demander un nouveau code
                <ArrowRight size={16} />
              </Link>
            </div>
          ) : (
            <>
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-soft text-brand-strong">
                <KeyRound size={24} />
              </span>
              <h1 className="mt-4 text-[24px] font-extrabold tracking-[-0.02em]">
                Choisis un nouveau mot de passe
              </h1>
              <p className="mt-2 text-[12.5px] font-medium leading-6 text-slate-500">
                {codeMode
                  ? "Saisis le code à 6 chiffres reçu par email, puis ton nouveau mot de passe. Le code expire dans 10 minutes."
                  : "Utilise au moins 8 caractères, dont une lettre et un chiffre. Ce lien expire dans 45 minutes."}
              </p>

              {error && (
                <div className="mt-4 flex items-start gap-2 rounded-2xl bg-rose-soft p-3 text-[11.5px] font-semibold leading-5 text-rose-strong ring-1 ring-rose-strong/20">
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  {error}
                </div>
              )}

              <form onSubmit={onSubmit} className="mt-4 space-y-3.5">
                {codeMode && (
                  <>
                    <label className="block">
                      <span className="mb-1.5 block text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-slate-500">
                        Adresse email
                      </span>
                      <span className="relative flex items-center">
                        <Mail
                          size={17}
                          className="pointer-events-none absolute left-3.5 text-slate-400"
                        />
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
                      </span>
                    </label>

                    <label className="block">
                      <span className="mb-1.5 block text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-slate-500">
                        Code reçu par email
                      </span>
                      <span className="relative flex items-center">
                        <KeyRound
                          size={17}
                          className="pointer-events-none absolute left-3.5 text-slate-400"
                        />
                        <input
                          value={code}
                          onChange={(event) =>
                            setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                          }
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          enterKeyHint="next"
                          required
                          maxLength={6}
                          placeholder="123456"
                          className={cn(inputClass, "tracking-[0.4em]")}
                        />
                      </span>
                    </label>
                  </>
                )}

                <label className="block">
                  <span className="mb-1.5 block text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-slate-500">
                    Nouveau mot de passe
                  </span>
                  <span className="relative flex items-center">
                    <Lock size={17} className="pointer-events-none absolute left-3.5 text-slate-400" />
                    <input
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      enterKeyHint="next"
                      required
                      minLength={8}
                      placeholder="8 caractères minimum"
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                      className="absolute right-2 grid h-11 w-11 place-items-center rounded-xl text-slate-400 transition hover:bg-surface hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </span>
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-slate-500">
                    Confirme le mot de passe
                  </span>
                  <span className="relative flex items-center">
                    <Lock size={17} className="pointer-events-none absolute left-3.5 text-slate-400" />
                    <input
                      value={confirm}
                      onChange={(event) => setConfirm(event.target.value)}
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      enterKeyHint="go"
                      required
                      minLength={8}
                      placeholder="Répète le mot de passe"
                      className={cn(inputClass)}
                    />
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={pending}
                  className="btn-shine inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand-500 text-[14px] font-extrabold text-white shadow-[0_18px_36px_-18px_rgba(90,69,232,0.95)] transition hover:-translate-y-0.5 disabled:pointer-events-none disabled:opacity-50"
                >
                  {pending ? <LoaderCircle size={18} className="animate-spin" /> : null}
                  Enregistrer le mot de passe
                  {!pending && <ArrowRight size={16} />}
                </button>
              </form>

              <div className="mt-4 flex items-center justify-center gap-1.5 text-[10.5px] font-bold text-slate-400">
                <ShieldCheck size={12} className="text-emerald-strong" />
                Code à usage unique, session sécurisée.
              </div>
            </>
          )}
        </div>

        <p className="mt-5 text-center text-[11.5px] font-semibold text-indigo-100/60">
          {codeMode ? "Code non reçu ?" : "Un souci avec le lien ?"}{" "}
          <Link
            to="/auth?mode=forgot"
            className="inline-flex min-h-11 items-center font-extrabold text-white underline underline-offset-2"
          >
            Demande-en un nouveau
          </Link>
        </p>
      </main>
    </div>
  );
}
