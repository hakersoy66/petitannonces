import { z } from "zod";

// Domaines réservés à la documentation (RFC 2606) ou non routables :
// les comptes créés avec ces adresses ne peuvent jamais être vérifiés.
export const BLOCKED_REGISTRATION_EMAIL_DOMAINS: ReadonlySet<string> = new Set(["example.org", "example.fr", "example.com", "example.net", "example.de", "example.be"]);

export function isBlockedRegistrationEmailDomain(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@").pop() ?? "";
  return BLOCKED_REGISTRATION_EMAIL_DOMAINS.has(domain);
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
