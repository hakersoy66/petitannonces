"use client";

import { AppIcon } from "../../components/app-icon";
import styles from "./page.module.css";

const pieces = Array.from({ length: 34 }, (_, index) => ({
  left: `${(index * 29) % 100}%`,
  delay: `${(index % 9) * 0.22}s`,
  duration: `${4.8 + (index % 7) * 0.35}s`,
}));

export default function WelcomePage(){
  return <div className={styles.page}>
    
    <div className={styles.confetti} aria-hidden="true">{pieces.map((piece,index)=><span key={index} className={styles.piece} style={{left:piece.left,animationDelay:piece.delay,animationDuration:piece.duration}}/>)}</div>
    <main className={styles.main}>
      <section className={styles.hero}>
        <div>
          <span className={styles.eyebrow}>Bienvenue chez Petit Annonces</span>
          <h1 className={styles.title}>Que souhaitez-vous faire maintenant ?</h1>
          <p className={styles.lead}>Créez votre première annonce ou découvrez les offres près de chez vous. Vous pouvez aussi retrouver votre espace personnel à tout moment.</p>
          <div className={styles.actions}>
            <a className={styles.primary} href="/deposer-une-annonce?mode=manual">Publier ma première annonce</a><a className={styles.secondary} href="/recherche">Explorer les annonces</a>
            <a className={styles.secondary} href="/mon-compte">Accéder à mon compte</a>
          </div>
        </div>
        <aside className={styles.gift}>
          <small>Crédit de bienvenue · selon éligibilité</small>
          <strong>5,00 €</strong>
          <p>Ce crédit Petit Annonces est utilisable pour les mises en avant et les prolongations d’annonces éligibles.</p>
          <div className={styles.giftNote}>Non retirable, non transférable et inutilisable pour acheter les biens d’un autre membre.</div>
        </aside>
      </section>

      <section className={styles.grid}>
        <article className={styles.card}><div className={styles.icon}>＋</div><h3>Publiez plus facilement</h3><p>Des formulaires adaptés à chaque catégorie vous aident à créer des annonces plus complètes et plus attractives.</p></article>
        <article className={styles.card}><div className={styles.icon}><AppIcon name="comments"/></div><h3>Centralisez vos échanges</h3><p>Messages, offres et transactions restent regroupés dans votre compte pour vous faire gagner du temps.</p></article>
        <article className={styles.card}><div className={styles.icon}><AppIcon name="shield"/></div><h3>Renforcez votre confiance</h3><p>Profil vérifié, historique, sécurité et outils de modération rendent vos échanges plus rassurants.</p></article>
      </section>
    </main>
  </div>
}
