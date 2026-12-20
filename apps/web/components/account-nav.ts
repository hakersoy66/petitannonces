import type { AppIconName } from "./app-icon";

/**
 * Single source of truth for the account menu item set.
 * Used by both the desktop account sidebar (account-sidebar.tsx) and the
 * mobile account drawer (site-header.tsx) so the two menus can never drift
 * apart again (previously the Pro tools, incl. "Abonnement & factures", only
 * existed in the mobile drawer and were missing from the sidebar).
 */
export type AccountKind = "PARTICULIER" | "PROFESSIONNEL" | null | undefined;

export type AccountNavLink = {
  href: string;
  label: string;
  icon: AppIconName;
  count?: "unreadConversations" | "unreadNotifications";
};

export type AccountNavGroup = {
  label: string;
  items: AccountNavLink[];
};

export function accountNavGroups(kind: AccountKind): AccountNavGroup[] {
  const pro = kind === "PROFESSIONNEL";
  const groups: AccountNavGroup[] = [
    {
      label: "Mes annonces",
      items: [
        { href: pro ? "/espace-pro" : "/mon-compte", label: pro ? "Tableau de bord Pro" : "Mon compte", icon: "home" },
        { href: pro ? "/espace-pro/annonces" : "/mon-compte/annonces", label: "Mes annonces", icon: "list" },
        { href: "/commandes", label: "Achats & ventes", icon: "credit-card" },
        { href: "/mon-compte/reservations", label: "Réservations", icon: "calendar" },
      ],
    },
    {
      label: "Messages & favoris",
      items: [
        { href: pro ? "/espace-pro/messages" : "/messages", label: "Messages", icon: "comments", count: "unreadConversations" },
        { href: "/mon-compte/notifications", label: "Notifications", icon: "bell", count: "unreadNotifications" },
        { href: "/mon-compte/favoris", label: "Favoris", icon: "heart" },
        { href: "/mon-compte/suivis", label: "Comptes suivis", icon: "bell" },
        { href: "/mon-compte/recherches", label: "Recherches enregistrées", icon: "search" },
        { href: "/mon-compte/decouvrir", label: "À découvrir", icon: "search" },
      ],
    },
    {
      label: "Paiements & abonnements",
      items: [
        { href: "/mon-compte/portefeuille", label: "Crédit Petit Annonces", icon: "wallet" },
        { href: "/mon-compte/paiements", label: "IBAN & versements", icon: "credit-card" },
        ...(pro
          ? [
              { href: "/espace-pro/abonnement", label: "Abonnement & factures", icon: "briefcase" as AppIconName },
              { href: "/espace-pro/ventes", label: "Ventes", icon: "credit-card" as AppIconName },
              { href: "/espace-pro/visibilite", label: "Visibilité", icon: "sparkles" as AppIconName },
              { href: "/espace-pro/boutiques", label: "Mes boutiques", icon: "store" as AppIconName },
              { href: "/espace-pro/analytics", label: "Analytics", icon: "gauge" as AppIconName },
            ]
          : []),
        { href: "/mon-compte/fidelite", label: "Fidélité & avantages", icon: "star" },
        { href: "/parrainage", label: "Parrainage · gagnez 5 €", icon: "handshake" },
      ],
    },
    {
      label: "Compte",
      items: [
        { href: "/mon-compte/profil", label: "Profil & vérification", icon: "user-shield" },
        ...(pro ? [{ href: "/espace-pro/entreprise", label: "Entreprise & profil", icon: "user-shield" as AppIconName }] : []),
        { href: "/mon-compte/adresses", label: "Adresses", icon: "location" },
        { href: "/mon-compte/activite", label: "Mon activité", icon: "gauge" },
        { href: "/mon-compte/reputation", label: "Réputation & badges", icon: "star" },
        { href: "/mon-compte/securite", label: "Sécurité", icon: "shield" },
        { href: "/mon-compte/parametres", label: "Paramètres", icon: "gears" },
        { href: "/assistance", label: "Support & assistance", icon: "comments" },
      ],
    },
  ];
  return groups;
}
