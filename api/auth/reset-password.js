import { sql, ensureSchema } from "../_lib/db.js";
import { findUserByEmail, hashPassword, hashToken } from "../_lib/auth.js";
import { publicOrigin } from "../_lib/mail.js";
import { checkResetCode, isOtpConfigured } from "../_lib/otp.js";
import {
  fail,
  isStrongPassword,
  isValidEmail,
  json,
  methodNotAllowed,
  normalizeEmail,
  parseBody,
  rateLimit,
  rateLimitIdentity,
  requireSameOrigin,
} from "../_lib/http.js";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const CODE_PATTERN = /^\d{6}$/;
const INVALID_CODE = "Ce code est incorrect ou a expiré. Demande-en un nouveau.";

export default async function handler(req, res) {
  if (req.method !== "POST") return methodNotAllowed(res, ["POST"]);
  if (!requireSameOrigin(req, res)) return;

  if (!rateLimit(req, "reset-password", { max: 10, windowMs: 10 * 60_000 })) {
    return fail(res, 429, "too_many_requests", "Trop de tentatives. Réessaie dans quelques minutes.");
  }

  const body = parseBody(req);
  const token = typeof body.token === "string" ? body.token.trim() : "";
  const email = normalizeEmail(body.email);
  const code = typeof body.code === "string" ? body.code.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const usesCode = !token;

  if (usesCode) {
    if (!isValidEmail(email)) {
      return fail(res, 400, "invalid_email", "Saisis l'adresse email de ton compte.");
    }
    if (!rateLimit(req, `reset-code:${rateLimitIdentity(email)}`, {
      max: 8,
      windowMs: 10 * 60_000,
    })) {
      return fail(res, 429, "too_many_requests", "Trop de tentatives pour cette adresse. Réessaie plus tard.");
    }
    if (!CODE_PATTERN.test(code)) {
      return fail(res, 400, "invalid_code", "Saisis le code à 6 chiffres reçu par email.");
    }
    if (!isOtpConfigured()) {
      return fail(
        res,
        503,
        "otp_not_configured",
        "La récupération par code n'est pas configurée. Contacte l'administrateur.",
      );
    }
  } else if (!TOKEN_PATTERN.test(token)) {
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
    let userId;

    if (usesCode) {
      // Le code est délivré par Neon Auth : il prouve la possession de l'adresse
      // sans qu'aucun fournisseur SMTP ne soit configuré côté application.
      const valid = await checkResetCode({ email, code, origin: publicOrigin(req) });
      if (!valid) return fail(res, 400, "invalid_code", INVALID_CODE);

      const user = await findUserByEmail(email);
      if (!user || !user.password_hash) {
        return fail(res, 400, "invalid_code", INVALID_CODE);
      }

      // Le fournisseur peut accepter plusieurs fois le même code : on consomme
      // ici la demande correspondante en une seule requête atomique.
      const consumed = await sql`
        UPDATE password_resets
        SET used_at = now()
        WHERE token_hash = (
          SELECT token_hash FROM password_resets
          WHERE user_id = ${user.id}
            AND used_at IS NULL
            AND kind = 'code'
            AND expires_at > now()
          ORDER BY created_at DESC
          LIMIT 1
          FOR UPDATE SKIP LOCKED
        )
        RETURNING token_hash
      `;
      if (consumed.length === 0) {
        return fail(res, 400, "invalid_code", INVALID_CODE);
      }
      userId = user.id;
    } else {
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
      userId = consumed[0].user_id;
    }

    const passwordHash = await hashPassword(password);

    await sql`
      UPDATE users
      SET password_hash = ${passwordHash}, updated_at = now()
      WHERE id = ${userId}
    `;
    // Déconnecte les autres appareils : un mot de passe oublié peut aussi
    // signifier un compte compromis.
    await sql`DELETE FROM sessions WHERE user_id = ${userId}`;
    await sql`DELETE FROM password_resets WHERE user_id = ${userId}`;

    return json(res, 200, { ok: true });
  } catch (error) {
    if (error?.status === 503) {
      return fail(res, 503, "db_not_configured", "La base de données n'est pas encore configurée.");
    }
    console.error("[reset-password]", error);
    return fail(res, 500, "server_error", "Réinitialisation impossible pour le moment.");
  }
}
