import { z } from "zod";
import { DISPOSABLE_EMAIL_DOMAINS_DATA } from "./disposable-email-domains.js";

// Domaines réservés à la documentation (RFC 2606) ou non routables :
// les comptes créés avec ces adresses ne peuvent jamais être vérifiés.
export const BLOCKED_REGISTRATION_EMAIL_DOMAINS: ReadonlySet<string> = new Set(["example.org", "example.fr", "example.com", "example.net", "example.de", "example.be"]);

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
