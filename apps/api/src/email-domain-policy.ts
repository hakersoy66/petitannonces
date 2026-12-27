import { z } from "zod";
import { DISPOSABLE_EMAIL_DOMAINS_DATA } from "./disposable-email-domains.js";

// Domaines réservés à la documentation (RFC 2606) ou non routables :
// les comptes créés avec ces adresses ne peuvent jamais être vérifiés.
// S'y ajoutent nos propres domaines de service (petitannonces.fr/.be) :
// aucune inscription avec une adresse de la plateforme elle-meme
// (risque d'usurpation d'identite de l'equipe), ainsi que test.fr,
// domaine de test observe dans la vague abusive du 2026-12-27.
export const BLOCKED_REGISTRATION_EMAIL_DOMAINS: ReadonlySet<string> = new Set(["example.org", "example.fr", "example.com", "example.net", "example.de", "example.be", "petitannonces.fr", "petitannonces.be", "test.fr"]);

// Domaines de messagerie jetable (à usage unique) : ces boîtes permettent de
// valider un compte sans identité réelle et sont utilisées en masse par les
// robots d'inscription. La liste complète vit dans disposable-email-domains.ts
// (liste canonique « disposable-email-domains » + domaines observés dans les
// vagues abusives, fusion du 2026-12-27) ; aucun domaine de FAI ou de
// messagerie légitime n'y figure.
export const DISPOSABLE_EMAIL_DOMAINS: ReadonlySet<string> = DISPOSABLE_EMAIL_DOMAINS_DATA;

export function isBlockedRegistrationEmailDomain(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@").pop() ?? "";
  const labels = domain.split(".");
  for (let i=0; i<labels.length-1; i++) {
    const suffix=labels.slice(i).join(".");
    if (BLOCKED_REGISTRATION_EMAIL_DOMAINS.has(suffix) || DISPOSABLE_EMAIL_DOMAINS.has(suffix)) return true;
  }
  return false;
}

// Schéma e-mail partagé par tous les parcours d'inscription (web, mobile, pro).
export function registrationEmail() {
  return z
    .string()
    .trim()
    .toLowerCase()
    .email()
    .refine((email) => !isBlockedRegistrationEmailDomain(email), {
      message: "Cette adresse e-mail n'est pas acceptée.",
    });
}
