import type { Metadata } from "next";
import Link from "next/link";
import { AppIcon } from "../components/app-icon";

export const metadata: Metadata = { title: { absolute: "Page introuvable | Petit Annonces" }, robots: { index: false } };

export default function NotFound() {
  return (
    <main style={{ width: "min(720px,calc(100% - 32px))", margin: "48px auto 80px", textAlign: "center" }}>
      <div style={{ background: "#fff", border: "1px solid #e2e8f2", borderRadius: 20, padding: "36px 24px" }}>
        <div style={{ width: 56, height: 56, margin: "0 auto 16px", display: "grid", placeItems: "center", borderRadius: 16, background: "#edf4ff", color: "#2563eb", fontSize: 24 }}>
          <AppIcon name="search" />
        </div>
        <p style={{ margin: 0, fontSize: 12, fontWeight: 800, letterSpacing: ".08em", color: "#57677f" }}>ERREUR 404</p>
        <h1 style={{ margin: "8px 0", fontSize: 28 }}>Cette page n’existe plus</h1>
        <p style={{ margin: "0 auto 22px", maxWidth: 460, color: "#57677f", lineHeight: 1.55 }}>
          L’annonce ou la page que vous cherchez a peut-être été supprimée ou déplacée.
        </p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
          <Link href="/recherche" style={{ background: "#2563eb", color: "#fff", padding: "12px 20px", borderRadius: 12, fontWeight: 750, textDecoration: "none" }}>Rechercher une annonce</Link>
          <Link href="/" style={{ background: "#edf4ff", color: "#1d4ed8", padding: "12px 20px", borderRadius: 12, fontWeight: 750, textDecoration: "none" }}>Retour à l’accueil</Link>
        </div>
      </div>
    </main>
  );
}
