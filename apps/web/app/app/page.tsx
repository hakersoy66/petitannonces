import type { Metadata } from "next";
import Image from "next/image";
import styles from "./bridge.module.css";

export const metadata: Metadata = {
  title: "L’application Petit Annonces",
  description: "Retrouvez Petit Annonces sur Android et installez le site sur l’écran d’accueil de votre iPhone.",
};

const googlePlayUrl = "https://play.google.com/store/apps/details?id=fr.petitannonces.petitannoncesapp";

export default function AppDiscoveryPage() {
  return (
    <main className={`${styles.page} ${styles.discoveryPage}`}>
      <article className={`${styles.card} ${styles.discoveryCard}`}>
        <header>
          <Image className={styles.brand} src="/icons/icon-192.png" width={52} height={52} alt="" />
          <h1>Petit Annonces sur mobile</h1>
          <p>Consultez les annonces, retrouvez vos messages et publiez depuis votre téléphone.</p>
        </header>
        <section className={styles.platform} aria-labelledby="app-android">
          <h2 id="app-android">Sur Android</h2>
          <a className={styles.primary} href={googlePlayUrl}>Ouvrir Google Play</a>
        </section>
        <section className={styles.platform} aria-labelledby="app-iphone">
          <h2 id="app-iphone">Sur iPhone</h2>
          <ol>
            <li>Ouvrez petitannonces.fr dans Safari.</li>
            <li>Touchez Partager, puis « Sur l’écran d’accueil ».</li>
            <li>Touchez « Ajouter » pour retrouver Petit Annonces sur votre écran d’accueil.</li>
          </ol>
          <a className={styles.secondary} href="/">Ouvrir Petit Annonces</a>
        </section>
      </article>
    </main>
  );
}
