import { sql, ensureSchema } from "../_lib/db.js";
import { hashPassword, hashToken } from "../_lib/auth.js";
import {
  fail,
  isStrongPassword,
  json,
  methodNotAllowed,
  parseBody,
  rateLimit,
  requireSameOrigin,
} from "../_lib/http.js";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export default async function handler(req, res) {
  if (req.method !== "POST") return methodNotAllowed(res, ["POST"]);
  if (!requireSameOrigin(req, res)) return;

  if (!rateLimit(req, "reset-password", { max: 10, windowMs: 10 * 60_000 })) {
    return fail(res, 429, "too_many_requests", "Trop de tentatives. Réessaie dans quelques minutes.");
  }

  const body = parseBody(req);
  const token = typeof body.token === "string" ? body.token.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!TOKEN_PATTERN.test(token)) {
    return fail(res, 400, "invalid_token", "Ce lien de réinitialisation est invalide.");
  }
  if (!isStrongPassword(password)) {
    return fail(
      res,
      400,
      "weak_password",
      "Le mot de passe doit contenir au moins 8 caractères, dont une lettre et un chiffre.",
    );
  }

  try {
    await ensureSchema();
    const tokenHash = hashToken(token);

    // Consomme le jeton en une seule requête : deux clics simultanés ne
    // peuvent pas définir deux mots de passe différents.
    const consumed = await sql`
      UPDATE password_resets
      SET used_at = now()
      WHERE token_hash = ${tokenHash}
        AND used_at IS NULL
        AND expires_at > now()
      RETURNING user_id
    `;
    if (consumed.length === 0) {
      return fail(
        res,
        400,
        "invalid_token",
        "Ce lien a expiré ou a déjà été utilisé. Demande-en un nouveau.",
      );
    }

    const userId = consumed[0].user_id;
    const passwordHash = await hashPassword(password);

    await sql`
      UPDATE users
      SET password_hash = ${passwordHash}, updated_at = now()
      WHERE id = ${userId}
    `;
    // Déconnecte les autres appareils : un mot de passe oublié peut aussi
    // signifier un compte compromis.
    await sql`DELETE FROM sessions WHERE user_id = ${userId}`;
    await sql`DELETE FROM password_resets WHERE user_id = ${userId} AND token_hash <> ${tokenHash}`;

    return json(res, 200, { ok: true });
  } catch (error) {
    if (error?.status === 503) {
      return fail(res, 503, "db_not_configured", "La base de données n'est pas encore configurée.");
    }
    console.error("[reset-password]", error);
    return fail(res, 500, "server_error", "Réinitialisation impossible pour le moment.");
  }
}
