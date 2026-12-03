import { randomBytes } from "node:crypto";

/**
 * Neon Auth (Better Auth) est déjà provisionné pour ce projet. Son fournisseur
 * d'email partagé permet d'envoyer un code à 6 chiffres sans clé SMTP : on s'en
 * sert comme preuve de possession de l'adresse quand aucun fournisseur
 * transactionnel n'est configuré.
 */
const BASE_URL = (process.env.NEON_AUTH_BASE_URL || "").replace(/\/+$/, "");
const TIMEOUT_MS = 6_000;

export function isOtpConfigured() {
  return Boolean(BASE_URL);
}

function emailForOtp(email, type) {
  return { email, type };
}

async function post(path, body, origin) {
  const response = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text.slice(0, 200) };
  }
  return { response, data, text };
}

async function ensureAuthUser({ email, name, origin }) {
  const { response, data } = await post(
    "/sign-up/email",
    {
      email,
      name: name || email.split("@")[0],
      password: randomBytes(32).toString("base64url"),
    },
    origin,
  );
  if (response.ok) return;
  // Un utilisateur créé lors d'une demande précédente (ou via Neon Auth) existe déjà.
  if (data?.code === "USER_ALREADY_EXISTS" || response.status === 409 || response.status === 422) {
    return;
  }
  throw Object.assign(new Error(`otp_signup_failed:${response.status}`), { status: 502 });
}

/** Envoie un code de réinitialisation à une adresse réelle. */
export async function sendResetCode({ req, email, name, origin }) {
  if (!BASE_URL) {
    throw Object.assign(new Error("Le service de code n'est pas configuré."), {
      code: "otp_not_configured",
      status: 503,
    });
  }
  await ensureAuthUser({ email, name, origin });
  const { response, data } = await post(
    "/email-otp/send-verification-otp",
    emailForOtp(email, "forget-password"),
    origin,
  );
  if (!response.ok) {
    throw Object.assign(new Error(`otp_send_failed:${response.status}:${data?.code || ""}`), {
      status: 502,
    });
  }
}

/**
 * Envoie un code de vérification à une nouvelle adresse email. Le type
 * `email-verification` ne crée aucun compte : il prouve simplement que la
 * boîte appartient bien à la personne connectée.
 */
export async function sendEmailChangeCode({ email, origin }) {
  if (!BASE_URL) {
    throw Object.assign(new Error("Le service de code n'est pas configuré."), {
      code: "otp_not_configured",
      status: 503,
    });
  }
  const { response, data } = await post(
    "/email-otp/send-verification-otp",
    emailForOtp(email, "email-verification"),
    origin,
  );
  if (!response.ok) {
    throw Object.assign(new Error(`otp_send_failed:${response.status}:${data?.code || ""}`), {
      status: 502,
    });
  }
}

/** Vérifie le code saisi. Renvoie true seulement si Neon Auth le valide. */
export async function checkResetCode({ email, code, origin }) {
  if (!BASE_URL) {
    throw Object.assign(new Error("Le service de code n'est pas configuré."), {
      code: "otp_not_configured",
      status: 503,
    });
  }
  const { response, data } = await post(
    "/email-otp/check-verification-otp",
    { email, otp: code, type: "forget-password" },
    origin,
  );
  if (response.ok && data?.success) return true;
  if (response.status === 400 && /INVALID_OTP/i.test(String(data?.code))) return false;
  throw Object.assign(new Error(`otp_check_failed:${response.status}:${data?.code || ""}`), {
    status: 502,
  });
}

/** Vérifie le code envoyé à la nouvelle adresse lors d'un changement d'email. */
export async function checkEmailChangeCode({ email, code, origin }) {
  if (!BASE_URL) {
    throw Object.assign(new Error("Le service de code n'est pas configuré."), {
      code: "otp_not_configured",
      status: 503,
    });
  }
  const { response, data } = await post(
    "/email-otp/check-verification-otp",
    { email, otp: code, type: "email-verification" },
    origin,
  );
  if (response.ok && data?.success) return true;
  if (response.status === 400 && /INVALID_OTP/i.test(String(data?.code))) return false;
  throw Object.assign(new Error(`otp_check_failed:${response.status}:${data?.code || ""}`), {
    status: 502,
  });
}

export { BASE_URL as OTP_BASE_URL };
