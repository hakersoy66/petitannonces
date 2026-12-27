import { resolveMx } from "node:dns/promises";

// ---------------------------------------------------------------------------
// Contrôle MX du domaine e-mail (partagé par tous les parcours d'inscription).
// Un domaine sans enregistrement MX (ou inexistant) ne peut recevoir aucun
// e-mail de vérification : l'inscription est refusée avec le même message que
// pour les domaines bloqués. Les erreurs DNS transitoires (timeout, SERVFAIL…)
// laissent passer (fail-open) pour ne jamais bloquer un vrai utilisateur.
// ---------------------------------------------------------------------------
const mxCache = new Map<string, { ok: boolean; expiresAt: number }>();
const MX_CACHE_TTL_MS = 10 * 60 * 1000;
const MX_CACHE_MAX = 5000;
const MX_LOOKUP_TIMEOUT_MS = 3000;

export async function emailDomainHasMx(email: string): Promise<boolean> {
  const domain = email.trim().toLowerCase().split("@").pop() ?? "";
  if (!domain) return false;
  const cached = mxCache.get(domain);
  if (cached && cached.expiresAt > Date.now()) return cached.ok;
  let ok: boolean;
  try {
    const records = await Promise.race([
      resolveMx(domain),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(Object.assign(new Error("mx_lookup_timeout"), { code: "ETIMEOUT" })), MX_LOOKUP_TIMEOUT_MS),
      ),
    ]);
    ok = Array.isArray(records) && records.some(record => Boolean(record.exchange?.trim()) && record.exchange !== ".");
  } catch (error) {
    const code = (error as NodeJS.ErrnoException | undefined)?.code;
    if (code === "ENOTFOUND" || code === "ENODATA") {
      ok = false;
    } else {
      // Erreur transitoire : on laisse passer, sans mettre en cache.
      console.warn(JSON.stringify({ event: "mx_lookup_fail_open", domain, code: code ?? "unknown" }));
      return true;
    }
  }
  if (mxCache.size >= MX_CACHE_MAX) mxCache.clear();
  mxCache.set(domain, { ok, expiresAt: Date.now() + MX_CACHE_TTL_MS });
  return ok;
}

// ---------------------------------------------------------------------------
// Cloudflare Turnstile : vérification du jeton CÔTÉ SERVEUR.
// Actif uniquement si TURNSTILE_SECRET_KEY est défini dans l'environnement.
// Sans clé, la vérification est désactivée (les autres couches restent actives).
// Si l'API Cloudflare est injoignable, on laisse passer (fail-open journalisé)
// pour ne pas bloquer toutes les inscriptions en cas de panne Cloudflare.
// ---------------------------------------------------------------------------
export function turnstileEnabled(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY?.trim());
}

export async function verifyTurnstileToken(token: string | undefined, remoteIp?: string, required = false): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) return !required;
  if (!token) return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (remoteIp) body.set("remoteip", remoteIp);
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;
    const data = (await response.json()) as { success?: boolean; hostname?: string };
    return data.success === true && (!required || ["petitannonces.fr", "www.petitannonces.fr"].includes(data.hostname ?? ""));
  } catch {
    console.warn(JSON.stringify({ event: required ? "turnstile_registration_fail_closed" : "turnstile_siteverify_fail_open" }));
    return !required;
  }
}

// Account creation always requires a valid token issued for the production site.
export function verifyRegistrationTurnstileToken(token: string | undefined, remoteIp?: string) {
  return verifyTurnstileToken(token, remoteIp, true);
}
