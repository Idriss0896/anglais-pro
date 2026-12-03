import { sql, ensureSchema } from "../_lib/db.js";
import { createSession, getSessionUser, publicUser } from "../_lib/auth.js";
import { publicOrigin } from "../_lib/mail.js";
import { checkEmailChangeCode, isOtpConfigured } from "../_lib/otp.js";
import {
  fail,
  json,
  methodNotAllowed,
  parseBody,
  rateLimit,
  requireSameOrigin,
} from "../_lib/http.js";

const CODE_PATTERN = /^\d{6}$/;

export default async function handler(req, res) {
  if (req.method !== "POST") return methodNotAllowed(res, ["POST"]);
  if (!requireSameOrigin(req, res)) return;
  if (!rateLimit(req, "verify-email-change", { max: 10, windowMs: 10 * 60_000 })) {
    return fail(res, 429, "too_many_requests", "Trop de tentatives. Réessaie dans quelques minutes.");
  }

  try {
    const sessionUser = await getSessionUser(req);
    if (!sessionUser) {
      return fail(res, 401, "unauthorized", "Connecte-toi pour confirmer ta nouvelle adresse.");
    }

    const body = parseBody(req);
    const code = typeof body.code === "string" ? body.code.trim() : "";
    if (!CODE_PATTERN.test(code)) {
      return fail(res, 400, "invalid_code", "Saisis le code à 6 chiffres reçu par email.");
    }
    if (!isOtpConfigured()) {
      return fail(
        res,
        503,
        "otp_not_configured",
        "La vérification d'adresse n'est pas disponible pour le moment.",
      );
    }

    await ensureSchema();
    const pending = await sql`
      SELECT new_email
      FROM email_changes
      WHERE user_id = ${sessionUser.id}
        AND expires_at > now()
      LIMIT 1
    `;
    if (pending.length === 0) {
      return fail(
        res,
        400,
        "code_expired",
        "Ce code a expiré. Demande un nouveau changement d'adresse.",
      );
    }
    const nextEmail = pending[0].new_email;

    const valid = await checkEmailChangeCode({
      email: nextEmail,
      code,
      origin: publicOrigin(req),
    });
    if (!valid) {
      return fail(res, 400, "invalid_code", "Ce code est incorrect. Vérifie l'email reçu.");
    }

    const duplicate = await sql`
      SELECT id FROM users WHERE email = ${nextEmail} AND id <> ${sessionUser.id} LIMIT 1
    `;
    if (duplicate.length > 0) {
      await sql`DELETE FROM email_changes WHERE user_id = ${sessionUser.id}`;
      return fail(res, 409, "email_taken", "Cette adresse email est déjà utilisée.");
    }

    const updated = await sql`
      UPDATE users
      SET email = ${nextEmail}, updated_at = now()
      WHERE id = ${sessionUser.id}
      RETURNING id, email, name, avatar, provider, created_at
    `;
    await sql`DELETE FROM email_changes WHERE user_id = ${sessionUser.id}`;

    // L'adresse de connexion change : on ferme toutes les sessions, y compris
    // celles qui auraient pu être volées, puis on en ouvre une nouvelle ici.
    await sql`DELETE FROM sessions WHERE user_id = ${sessionUser.id}`;
    await createSession(req, res, sessionUser.id);

    return json(res, 200, { user: publicUser(updated[0]) });
  } catch (error) {
    if (error?.code === "23505") {
      return fail(res, 409, "email_taken", "Cette adresse email est déjà utilisée.");
    }
    if (error?.status === 503) {
      return fail(res, 503, "db_not_configured", "La base de données n'est pas encore configurée.");
    }
    console.error("[verify-email-change]", error);
    return fail(res, 500, "server_error", "Impossible de confirmer la nouvelle adresse.");
  }
}
