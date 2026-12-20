import type { CSSProperties } from "react";
import { isHolidaySeason } from "../lib/holiday";
import styles from "./holiday.module.css";

export { isHolidaySeason };

export function SantaHat({ className = "" }: { className?: string }) {
  if (!isHolidaySeason()) return null;
  return (
    <svg className={`${styles.santaHat} ${className}`} viewBox="0 0 40 30" aria-hidden="true" focusable="false">
      <path d="M6 24 C8 12 16 4 27 3 C34 2.4 38 6 37.5 10.5 C37.1 14 34 15.5 31 14.6 C28.5 13.9 28 11 29.6 9.2 C24 11 19 17 17.5 24 Z" fill="#d64541" />
      <rect x="3" y="22.5" width="27" height="6" rx="3" fill="#ffffff" stroke="#c9d9ee" strokeWidth="1" />
      <circle cx="36.5" cy="12.5" r="4.2" fill="#ffffff" stroke="#c9d9ee" strokeWidth="1" />
    </svg>
  );
}

export function SnowflakeIcon({ className = "" }: { className?: string }) {
  if (!isHolidaySeason()) return null;
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false">
      <path d="M12 2v20M4 6l16 12M20 6L4 18M12 2l-2.5 2.5M12 2l2.5 2.5M12 22l-2.5-2.5M12 22l2.5-2.5" />
    </svg>
  );
}

const FLAKES = Array.from({ length: 34 }, (_, i) => ({
  left: (i * 29.7) % 100,
  size: 2.5 + ((i * 7) % 4),
  duration: 9 + ((i * 13) % 9),
  delay: -((i * 17) % 14),
  drift: ((i * 11) % 41) - 20,
  opacity: 0.45 + ((i * 5) % 5) * 0.11,
}));

export function Snowfall({ fall = 320, className = "" }: { fall?: number; className?: string }) {
  if (!isHolidaySeason()) return null;
  return (
    <span className={`${styles.snowfall} ${className}`} aria-hidden="true">
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className={styles.flake}
          style={
            {
              left: `${f.left}%`,
              width: f.size,
              height: f.size,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              "--flake-drift": `${f.drift}px`,
              "--flake-fall": `${fall}px`,
              "--flake-opacity": f.opacity,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}

export function AuthHolidayDecor() {
  if (!isHolidaySeason()) return null;
  return (
    <>
      <Snowfall fall={340} className={styles.authSnow} />
      <span className={styles.snowCap} aria-hidden="true" />
      <svg className={styles.snowman} viewBox="0 0 60 74" aria-hidden="true" focusable="false">
        <circle cx="30" cy="52" r="19" fill="#ffffff" stroke="#cfdff5" strokeWidth="1.6" />
        <circle cx="30" cy="24" r="13" fill="#ffffff" stroke="#cfdff5" strokeWidth="1.6" />
        <circle cx="25.5" cy="22" r="1.7" fill="#102747" />
        <circle cx="34.5" cy="22" r="1.7" fill="#102747" />
        <path d="M30 25.5 L41 28.5 L30 30 Z" fill="#e07b39" />
        <circle cx="21" cy="27.5" r="2.4" fill="#f6c9c7" opacity=".8" />
        <circle cx="39" cy="27.5" r="2.4" fill="#f6c9c7" opacity=".8" />
        <rect x="17" y="34.5" width="26" height="6.5" rx="3.2" fill="#2563eb" />
        <path d="M38 40 h6.5 v13 a3 3 0 0 1 -6.5 0 Z" fill="#174bb4" />
        <circle cx="30" cy="48" r="1.9" fill="#102747" />
        <circle cx="30" cy="56" r="1.9" fill="#102747" />
        <path d="M13 48 L3 40 M47 48 L57 39" stroke="#8a5a3b" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M18 14 C20 6 26 2.5 33 2.8 C38.5 3 41.5 6 41 9.6 C40.6 12.2 38.2 13.2 36 12.4 C34.2 11.8 34 9.6 35.2 8.4 C30.5 10 27 13.5 26.4 17 Z" fill="#d64541" />
        <rect x="15.5" y="15" width="21" height="4.8" rx="2.4" fill="#ffffff" stroke="#e3edf9" strokeWidth=".8" />
        <circle cx="40.5" cy="11" r="3.2" fill="#ffffff" stroke="#e3edf9" strokeWidth=".8" />
      </svg>
    </>
  );
}

const GIFT_LINKS: [string, string][] = [
  ["Jouets", "/categorie/jouets"],
  ["Jeux vidéo", "/categorie/jeux-video"],
  ["High-tech", "/categorie/high-tech"],
  ["Mode", "/categorie/mode"],
  ["Enfants & bébé", "/categorie/enfants-bebe"],
  ["Sports & loisirs", "/categorie/sports-loisirs"],
];

export function HolidayGiftStrip() {
  if (!isHolidaySeason()) return null;
  return (
    <section className={styles.giftStrip} aria-label="Idées cadeaux">
      <span className={styles.giftStripTitle}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="8" width="18" height="4" rx="1" />
          <path d="M5 12v9h14v-9M12 8v13M12 8s-4.5.2-4.5-2.4C7.5 3.2 11 3 12 8Zm0 0s4.5.2 4.5-2.4C16.5 3.2 13 3 12 8Z" />
        </svg>
        Idées cadeaux
      </span>
      <div className={styles.giftChips}>
        {GIFT_LINKS.map(([label, href]) => (
          <a key={href} href={href}>{label}</a>
        ))}
      </div>
    </section>
  );
}

export { styles as holidayStyles };
