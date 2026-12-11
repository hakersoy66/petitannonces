import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      // Public, watermarked listing photos only; the remaining API stays excluded.
      allow: ["/", "/api/media/watermark/"],
      disallow: [
        "/api/", "/mon-compte", "/espace-pro", "/commandes", "/messages",
        "/notifications", "/checkout", "/connexion", "/inscription", "/mot-de-passe-oublie",
        "/reinitialiser-mot-de-passe", "/verifier-email", "/verifiez-votre-email",
        "/deposer-une-annonce", "/importer-une-annonce", "/espace-partenaire"
      ],
    },
    sitemap: "https://petitannonces.fr/sitemap.xml",
    host: "https://petitannonces.fr",
  };
}
