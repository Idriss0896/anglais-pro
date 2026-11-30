import { useState, useSyncExternalStore } from "react";
import { ArrowUpRight, CheckCircle2, Home, Save } from "@/lib/icons";
import { Button } from "@/components/Button";
import {
  getInstallPrompt,
  isIosDevice,
  isStandalone,
  requestInstall,
  subscribeInstallPrompt,
} from "@/lib/pwa";

export function InstallCard() {
  const prompt = useSyncExternalStore(subscribeInstallPrompt, getInstallPrompt, () => null);
  const installed = isStandalone();
  const ios = isIosDevice();
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [accepted, setAccepted] = useState(false);

  async function install() {
    setPending(true);
    setMessage(null);
    try {
      const outcome = await requestInstall();
      if (outcome === "accepted") {
        setAccepted(true);
      } else if (outcome === "dismissed") {
        setMessage("Installation annulée. Tu peux réessayer quand tu veux.");
      }
    } finally {
      setPending(false);
    }
  }

  if (installed || accepted) {
    return (
      <div role="status" className="flex items-center gap-3 px-5 py-4">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-soft text-emerald-strong">
          <CheckCircle2 size={18} />
        </span>
        <div>
          <p className="text-[12.5px] font-extrabold text-ink">
            {installed ? "Application installée" : "Installation lancée"}
          </p>
          <p className="text-[10.5px] font-medium leading-4 text-slate-500">
            {installed
              ? "ANGLO CLUB s'ouvre comme une app et reste disponible hors ligne."
              : "L'icône ANGLO CLUB apparaît sur ton écran d'accueil."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 px-5 py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-strong">
            <Home size={18} strokeWidth={2.2} />
          </span>
          <div className="min-w-0">
            <p className="text-[12.5px] font-extrabold text-ink">Installer sur l'écran d'accueil</p>
            <p className="text-[10.5px] font-medium leading-4 text-slate-500">
              {ios
                ? "Sur iPhone : bouton Partager, puis « Sur l'écran d'accueil »."
                : prompt
                  ? "Une icône, le plein écran et l'accès hors ligne."
                  : "Depuis le menu du navigateur : « Installer l'application »."}
            </p>
          </div>
        </div>

        {ios ? (
          <span className="inline-flex h-11 shrink-0 items-center gap-1.5 self-start rounded-full bg-surface-soft px-3.5 text-[11px] font-extrabold text-slate-600 ring-1 ring-line sm:self-auto">
            <ArrowUpRight size={16} />
            Partager
          </span>
        ) : prompt ? (
          <Button
            variant="soft"
            size="sm"
            icon={Save}
            onClick={() => void install()}
            disabled={pending}
            className="shrink-0 self-start sm:self-auto"
          >
            {pending ? "Installation…" : "Installer"}
          </Button>
        ) : (
          <span className="inline-flex h-11 shrink-0 items-center gap-1.5 self-start rounded-full bg-surface-soft px-3.5 text-[11px] font-extrabold text-slate-600 ring-1 ring-line sm:self-auto">
            <Save size={16} />
            Menu du navigateur
          </span>
        )}
      </div>

      {message && (
        <p
          role="status"
          aria-live="polite"
          className="rounded-2xl bg-emerald-soft px-3.5 py-2.5 text-[11px] font-bold leading-4 text-emerald-strong ring-1 ring-emerald-strong/20"
        >
          {message}
        </p>
      )}
    </div>
  );
}
