import { randomBytes } from "node:crypto";
import { sql, ensureSchema } from "../_lib/db.js";
import { hashToken, findUserByEmail } from "../_lib/auth.js";
import { isEmailConfigured, publicOrigin, sendPasswordResetEmail } from "../_lib/mail.js";
import { isOtpConfigured, sendResetCode } from "../_lib/otp.js";
import {
  fail,
  isValidEmail,
  json,
  methodNotAllowed,
  normalizeEmail,
  parseBody,
  rateLimit,
  rateLimitIdentity,
  requireSameOrigin,
} from "../_lib/http.js";

const TOKEN_MINUTES = 45;

export default async function handler(req, res) {
  if (req.method !== "POST") return methodNotAllowed(res, ["POST"]);
  if (!requireSameOrigin(req, res)) return;

  if (!rateLimit(req, "forgot-password", { max: 5, windowMs: 10 * 60_000 })) {
    return fail(res, 429, "too_many_requests", "Trop de demandes. Réessaie dans quelques minutes.");
  }

  const body = parseBody(req);
  const email = normalizeEmail(body.email);
  if (!isValidEmail(email)) {
    return fail(res, 400, "invalid_email", "Saisis une adresse email valide.");
  }
  if (
    !rateLimit(req, `forgot-account:${rateLimitIdentity(email)}`, {
      max: 3,
      windowMs: 60 * 60_000,
    })
  ) {
    return fail(res, 429, "too_many_requests", "Trop de demandes pour cette adresse. Réessaie plus tard.");
  }

  // Sans service d'email ni code, on prévient tout le monde de la même façon :
  // aucune information sur l'existence ou non du compte ne fuit.
  if (!isEmailConfigured() && !isOtpConfigured()) {
    if (process.env.NODE_ENV !== "production") {
      return devFallback(req, res, email);
    }
    return fail(
      res,
      503,
      "email_not_configured",
      "La récupération par mot de passe n'est pas encore activée. Contacte l'administrateur.",
    );
  }

  const usesEmailLink = isEmailConfigured();
  const method = usesEmailLink ? "email" : "code";
  const minutes = usesEmailLink ? TOKEN_MINUTES : 10;
  const origin = publicOrigin(req);

  try {
    await ensureSchema();
    const user = await findUserByEmail(email);
    if (user && user.password_hash) {
      if (usesEmailLink) {
        const token = randomBytes(32).toString("base64url");
        const expiresAt = new Date(Date.now() + TOKEN_MINUTES * 60 * 1000).toISOString();

        // Un seul lien actif par compte : une ancienne demande ne peut pas
        // réinitialiser le mot de passe après coup.
        await sql`DELETE FROM password_resets WHERE user_id = ${user.id} AND used_at IS NULL`;
        await sql`DELETE FROM password_resets WHERE expires_at < now()`;
        await sql`
          INSERT INTO password_resets (token_hash, user_id, expires_at)
          VALUES (${hashToken(token)}, ${user.id}, ${expiresAt})
        `;

        const url = `${origin}/#/reset-password?token=${token}`;
        try {
          await sendPasswordResetEmail({ req, to: user.email, url });
        } catch (error) {
          // L'email n'est pas parti : on retire le jeton inutilisable.
          await sql`DELETE FROM password_resets WHERE token_hash = ${hashToken(token)}`;
          console.error("[forgot-password] envoi impossible", error);
        }
      } else {
        try {
          await sendResetCode({ req, email: user.email, name: user.name, origin });
          // Une seule demande de code active : le rejeu d'un code déjà utilisé
          // est bloqué côté application (voir reset-password).
          await sql`DELETE FROM password_resets WHERE user_id = ${user.id} AND used_at IS NULL AND kind = 'code'`;
          await sql`
            INSERT INTO password_resets (token_hash, user_id, expires_at, kind)
            VALUES (
              ${hashToken(randomBytes(32).toString("base64url"))},
              ${user.id},
              ${new Date(Date.now() + minutes * 60 * 1000).toISOString()},
              'code'
            )
          `;
        } catch (error) {
          console.error("[forgot-password] code impossible", error);
          return fail(
            res,
            502,
            "code_send_failed",
            "Impossible d'envoyer le code pour le moment. Réessaie dans un instant.",
          );
        }
      }
    } else {
      // Même durée de réponse pour un compte inconnu (anti-énumération).
      await new Promise((resolve) => setTimeout(resolve, 140));
    }
    return json(res, 200, { ok: true, method, minutes });
  } catch (error) {
    if (error?.status === 503) {
      return fail(res, 503, "db_not_configured", "La base de données n'est pas encore configurée.");
    }
    console.error("[forgot-password]", error);
    return fail(res, 500, "server_error", "Demande impossible pour le moment.");
  }
}

/**
 * En développement uniquement : sans fournisseur d'email, l'API renvoie le lien
 * pour pouvoir tester le parcours de bout en bout. Jamais actif en production.
 */
async function devFallback(req, res, email) {
  try {
    await ensureSchema();
    const user = await findUserByEmail(email);
    if (!user || !user.password_hash) {
      return json(res, 200, { ok: true });
    }
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + TOKEN_MINUTES * 60 * 1000).toISOString();
    await sql`DELETE FROM password_resets WHERE user_id = ${user.id} AND used_at IS NULL`;
    await sql`
      INSERT INTO password_resets (token_hash, user_id, expires_at)
      VALUES (${hashToken(token)}, ${user.id}, ${expiresAt})
    `;
    const devUrl = `${publicOrigin(req)}/#/reset-password?token=${token}`;
    console.warn("[forgot-password] mode développement, lien de réinitialisation :", devUrl);
    return json(res, 200, { ok: true, devUrl });
  } catch (error) {
    console.error("[forgot-password] mode développement", error);
    return fail(res, 500, "server_error", "Demande impossible pour le moment.");
  }
}

export { TOKEN_MINUTES };
