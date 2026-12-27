import { z } from "zod";

// Domaines réservés à la documentation (RFC 2606) ou non routables :
// les comptes créés avec ces adresses ne peuvent jamais être vérifiés.
export const BLOCKED_REGISTRATION_EMAIL_DOMAINS: ReadonlySet<string> = new Set(["example.org", "example.fr", "example.com", "example.net", "example.de", "example.be"]);

// Domaines de messagerie jetable (à usage unique) : ces boîtes permettent de
// valider un compte sans identité réelle et sont utilisées en masse par les
// robots d'inscription. Liste volontairement limitée aux fournisseurs jetables
// connus et aux domaines observés dans les vagues d'inscriptions abusives ;
// aucun domaine de FAI ou de messagerie légitime n'y figure.
export const DISPOSABLE_EMAIL_DOMAINS: ReadonlySet<string> = new Set([
  // Domaines observés dans la vague du 27/12/2026
  "guerrillamailblock.com",
  "yopmail.com",
  "10mail.org",
  "10mail.xyz",
  "picomail.biz",
  "maximail.vip",
  "maximail.fyi",
  "mailpwr.com",
  "emlhub.com",
  // Fournisseurs jetables connus
  "mailinator.com",
  "mailinator.net",
  "mailinator.org",
  "guerrillamail.com",
  "guerrillamail.net",
  "guerrillamail.org",
  "guerrillamail.biz",
  "guerrillamail.de",
  "guerrillamail.info",
  "sharklasers.com",
  "grr.la",
  "yopmail.fr",
  "yopmail.net",
  "cool.fr.nf",
  "jetable.fr.nf",
  "nospam.ze.tc",
  "nomail.xl.cx",
  "mega.zik.dj",
  "speed.1s.fr",
  "courriel.fr.nf",
  "moncourrier.fr.nf",
  "monemail.fr.nf",
  "monmail.fr.nf",
  "10minutemail.com",
  "10minutemail.net",
  "tempmail.com",
  "tempmail.net",
  "temp-mail.org",
  "temp-mail.io",
  "temp-mail.com",
  "throwawaymail.com",
  "throwaway.email",
  "getnada.com",
  "nada.email",
  "maildrop.cc",
  "tempmailo.com",
  "mohmal.com",
  "mailnesia.com",
  "trashmail.com",
  "trashmail.net",
  "fakeinbox.com",
  "mailcatch.com",
  "dispostable.com",
  "discard.email",
  "discardmail.com",
  "mailnull.com",
  "spamgourmet.com",
  "mytemp.email",
  "tempinbox.com",
  "emailondeck.com",
  "getairmail.com",
  "pokemail.net",
  "spam4.me",
  "mailsac.com",
  "inboxes.com",
  "mintemail.com",
  "1secmail.com",
  "1secmail.org",
  "1secmail.net",
  "minuteinbox.com",
  "fakemail.net",
  "incognitomail.org",
  "anonymbox.com",
  "mailtemp.info",
  "tempemail.net",
]);

export function isBlockedRegistrationEmailDomain(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@").pop() ?? "";
  return BLOCKED_REGISTRATION_EMAIL_DOMAINS.has(domain) || DISPOSABLE_EMAIL_DOMAINS.has(domain);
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
