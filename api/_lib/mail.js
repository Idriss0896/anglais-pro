import { requestUrl } from "./http.js";

const RESEND_KEY = process.env.RESEND_API_KEY || "";
const BREVO_KEY = process.env.BREVO_API_KEY || "";
const MAIL_TIMEOUT_MS = 9_000;

export function isEmailConfigured() {
  return Boolean(RESEND_KEY || BREVO_KEY);
}

/** Origine publique utilisée dans les liens envoyés par email. */
export function publicOrigin(req) {
  const configured = (process.env.APP_ORIGIN || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)[0];
  if (configured) return configured.replace(/\/+$/, "");
  return requestUrl(req).origin;
}

function sender() {
  const name = process.env.MAIL_FROM_NAME || "ANGLO CLUB";
  const explicit = process.env.MAIL_FROM || process.env.RESEND_FROM || "";
  const bracketed = explicit.match(/<([^>]+)>/)?.[1];
  const email =
    process.env.MAIL_FROM_EMAIL ||
    process.env.BREVO_SENDER ||
    bracketed ||
    explicit ||
    "onboarding@resend.dev";
  // Certains fournisseurs n'acceptent que l'adresse, d'autres le format nom <adresse>.
  return {
    name,
    email,
    formatted: explicit.includes("<") ? explicit : `${name} <${email}>`,
  };
}

function resetEmail({ url }) {
  const subject = "Réinitialise ton mot de passe ANGLO CLUB";
  const text = [
    "Bonjour,",
    "",
    "Tu as demandé à réinitialiser le mot de passe de ton compte ANGLO CLUB.",
    "Ouvre ce lien pour choisir un nouveau mot de passe (valable 45 minutes) :",
    "",
    url,
    "",
    "Si tu n'es pas à l'origine de cette demande, ignore cet email : ton mot de passe reste inchangé.",
    "",
    "À bientôt,",
    "ANGLO CLUB",
  ].join("\n");

  const html = `<!doctype html>
<html lang="fr">
  <body style="margin:0;padding:0;background:#f4f1fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#17162b;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">Réinitialise ton mot de passe ANGLO CLUB (lien valable 45 minutes).</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f1fb;padding:28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#ffffff;border-radius:24px;overflow:hidden;box-shadow:0 24px 60px -32px rgba(35,20,90,.45);">
            <tr>
              <td style="background:#7c2dff;padding:26px 28px;color:#ffffff;">
                <p style="margin:0;font-size:13px;letter-spacing:.16em;text-transform:uppercase;font-weight:700;opacity:.85;">ANGLO CLUB</p>
                <h1 style="margin:8px 0 0;font-size:23px;line-height:1.25;">Réinitialise ton mot de passe</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Bonjour,</p>
                <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">
                  Tu as demandé à réinitialiser le mot de passe de ton compte ANGLO CLUB.
                </p>
                <p style="margin:0 0 22px;font-size:15px;line-height:1.6;">
                  Clique sur le bouton ci-dessous pour choisir un nouveau mot de passe. Le lien reste valable <strong>45 minutes</strong>.
                </p>
                <p style="margin:0 0 24px;text-align:center;">
                  <a href="${url}" style="display:inline-block;background:#7c2dff;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:14px 26px;border-radius:14px;">
                    Choisir un nouveau mot de passe
                  </a>
                </p>
                <p style="margin:0 0 8px;font-size:12.5px;line-height:1.6;color:#6b6880;">
                  Si le bouton ne fonctionne pas, copie ce lien dans ton navigateur :
                </p>
                <p style="margin:0 0 22px;font-size:12px;line-height:1.5;color:#7c2dff;word-break:break-all;">${url}</p>
                <p style="margin:0;font-size:12.5px;line-height:1.6;color:#6b6880;">
                  Tu n'es pas à l'origine de cette demande ? Ignore simplement cet email : ton mot de passe reste inchangé.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 28px 26px;border-top:1px solid #ece8f7;font-size:11.5px;color:#8a879c;">
                ANGLO CLUB — Apprendre l'anglais, du niveau débutant au professionnel.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}

async function postJson(url, headers, payload) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(MAIL_TIMEOUT_MS),
  });
  if (!response.ok) {
    let detail = "";
    try {
      detail = (await response.text()).slice(0, 300);
    } catch {
      // Le corps d'erreur n'est pas indispensable au diagnostic.
    }
    throw new Error(`email_provider_error:${response.status}:${detail}`);
  }
}

/**
 * Envoie le lien de réinitialisation. Resend et Brevo sont supportés ; Brevo
 * accepte un expéditeur vérifié sans domaine, ce qui évite d'acheter un nom de
 * domaine pour démarrer.
 */
export async function sendPasswordResetEmail({ req, to, url }) {
  const content = resetEmail({ url });
  const from = sender();

  if (RESEND_KEY) {
    await postJson(
      "https://api.resend.com/emails",
      { Authorization: `Bearer ${RESEND_KEY}` },
      {
        from: from.formatted,
        to: [to],
        subject: content.subject,
        text: content.text,
        html: content.html,
      },
    );
    return;
  }

  if (BREVO_KEY) {
    await postJson(
      "https://api.brevo.com/v3/smtp/email",
      { "api-key": BREVO_KEY },
      {
        sender: { name: from.name, email: from.email },
        to: [{ email: to }],
        subject: content.subject,
        htmlContent: content.html,
        textContent: content.text,
      },
    );
    return;
  }

  throw Object.assign(new Error("La messagerie n'est pas configurée."), {
    code: "email_not_configured",
    status: 503,
  });
}

export { resetEmail };
