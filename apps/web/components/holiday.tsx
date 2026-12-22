"use client";
import { createContext, useContext, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { HolidayMode } from "../lib/holiday";
import { isHolidaySeason } from "../lib/holiday";
import styles from "./holiday.module.css";

const HolidayContext = createContext(false);

export function HolidayProvider({ initial, children }: { initial: boolean; children: ReactNode }) {
  const [enabled, setEnabled] = useState(initial);
  useEffect(() => {
    let current: AbortController | undefined;
    async function refresh() {
      if (document.hidden) return;
      current?.abort();
      const request = current = new AbortController();
      try {
        const response = await fetch("/api/public/maintenance-status", {cache:"no-store", signal:request.signal});
        if (!response.ok) return;
        const mode: HolidayMode = (await response.json()).holidayMode;
        if (!request.signal.aborted && ["on","off","auto"].includes(mode)) setEnabled(isHolidaySeason(mode));
      } catch { /* Keep the last known setting while offline. */ }
    }
    void refresh();
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      current?.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return <HolidayContext.Provider value={enabled}>{children}</HolidayContext.Provider>;
}

export function HolidayGreeting() {
  if (!useContext(HolidayContext)) return null;
  return <span className={styles.footerGreeting}><SnowflakeIcon/>Joyeuses fêtes !</span>;
}

export function SantaHat({ className = "" }: { className?: string }) {
  if (!useContext(HolidayContext)) return null;
  return (
    <svg className={`${styles.santaHat} ${className}`} viewBox="0 0 42 32" aria-hidden="true" focusable="false">
      <path d="M5 25C7 17 10 5 20 3C30 1 36 7 37 15L30 16C27 10 24 11 22 17L24 25Z" fill="#d92e3d" stroke="#ad2033" strokeWidth="1.1" strokeLinejoin="round"/>
      <path d="M11 22C13 13 16 7 22 5" stroke="#f87171" strokeWidth="2" strokeLinecap="round" fill="none"/>
      <rect x="3" y="23" width="25" height="7" rx="3.5" fill="#fff" stroke="#d4e0ed" strokeWidth="1"/>
      <circle cx="36" cy="17" r="5" fill="#fff" stroke="#d4e0ed" strokeWidth="1"/>
    </svg>
  );
}


/** A decorative, CSS-only flight; no third-party graphics, scripts or clicks. */
function Reindeer({ x, delay, lead = false }: { x: number; delay: number; lead?: boolean }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <g className={styles.deerBounce} style={{ animationDelay: `${delay}s` }}>
        <g fill="none" stroke="#81502e" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
          <path className={styles.farLegs} d="M16 76L7 95L19 105M39 76L34 97L49 101"/>
        </g>
        <ellipse cx="27" cy="68" rx="31" ry="15" transform="rotate(-11 27 68)" fill="#b97742"/>
        <path d="M7 67Q-6 69 -9 57Q2 54 7 63" fill="#e8c19c"/>
        <path d="M37 67Q46 54 45 42L55 38Q60 51 51 69L44 77Z" fill="#c68a51"/>
        <path d="M41 70Q47 64 48 53L54 54Q53 68 45 76Z" fill="#f3d9b8"/>
        <path d="M45 42Q37 34 41 28Q49 29 52 39M55 39Q62 28 68 31Q68 39 61 43" fill="#b97742" stroke="#81502e" strokeWidth="1"/>
        <path d="M50 35L46 24L39 18M46 24L49 14M57 35L60 23L67 17M60 23L58 13" fill="none" stroke="#79502e" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M45 44Q48 35 58 38Q64 39 67 46L75 48Q77 54 70 57L57 56Q47 58 43 51Z" fill="#c68a51"/>
        <path d="M61 49Q65 47 74 48L75 53Q70 58 62 56Z" fill="#e3b58a"/>
        <circle cx="61" cy="44" r="1.8" fill="#382922"/>
        <ellipse className={lead ? styles.ruby : undefined} cx="74" cy="50" rx="3.7" ry="3" fill={lead ? "#ef354d" : "#503024"}/>
        <path className={styles.nearLegs} d="M13 76L26 93L39 88M46 72L60 84L70 79" fill="none" stroke="#a96535" strokeWidth="5.8" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M36 55L45 80M43 58L52 72" fill="none" stroke="#b91c36" strokeWidth="4.8" strokeLinecap="round"/>
        <circle cx="45" cy="76" r="3" fill="#ffdc82"/>
      </g>
    </g>
  );
}

export function SantaFlight() {
  if (!useContext(HolidayContext)) return null;
  return (
    <div className={styles.santaSky} aria-hidden="true">
      {Array.from({ length: 14 }, (_, i) => (
        <span key={i} className={styles.crystal} style={{left: (i * 43 % 99) + "%", animationDelay: -i * 3.7 + "s", animationDuration: (14 + i % 7) + "s"}}>{i % 3 ? "•" : "❄"}</span>
      ))}
      <div className={styles.parcel}>
        <svg viewBox="0 0 52 74" focusable="false">
          <path d="M3 26L21 55M49 26L31 55M17 25L24 55M35 25L28 55" stroke="#7186a4" fill="none"/>
          <path fill="#d92340" d="M2 28C2 -5 50 -5 50 28Q42 22 35 28Q26 22 17 28Q10 22 2 28"/>
          <path fill="#fff5da" d="M17 28Q17 8 26 3Q35 8 35 28Q26 22 17 28"/>
          <rect x="14" y="52" width="24" height="20" rx="3" fill="#c92243"/>
          <path d="M26 52V72M13 57H39" stroke="#ffce50" strokeWidth="5"/>
          <path d="M26 52C6 52 20 38 26 52C32 38 46 52 26 52" stroke="#ffce50" strokeWidth="2.5" fill="none"/>
        </svg>
      </div>
      <div className={styles.santaFlight}>
        <svg className={styles.santaFloat} viewBox="0 0 520 132" focusable="false" xmlns="http://www.w3.org/2000/svg">
          <g className={styles.magicTrail} fill="#f5bd48">
            <path d="M10 80L12 87L19 89L12 91L10 98L8 91L1 89L8 87ZM42 72L45 82L55 85L45 88L42 98L39 88L29 85L39 82ZM74 92L76 99L83 101L76 103L74 110L72 103L65 101L72 99Z"/>
            <circle cx="27" cy="105" r="2.8" opacity=".8"/><circle cx="60" cy="68" r="2.3" opacity=".8"/><circle cx="5" cy="111" r="1.8"/>
          </g>
          <g fill="none" stroke="#c99a45" strokeWidth="2.5" strokeLinecap="round">
            <path d="M185 70Q238 88 277 72T370 70T464 64"/>
            <path d="M185 76Q239 93 284 76T373 74T468 68" opacity=".65"/>
          </g>
          <Reindeer x={232} delay={-.22}/>
          <Reindeer x={328} delay={-.10}/>
          <Reindeer x={424} delay={0} lead/>
          <g>
            <path d="M99 62Q85 51 93 36Q105 18 123 31L129 24L139 27L136 36Q149 51 141 69Z" fill="#b48b54" stroke="#805733" strokeWidth="1.6"/>
            <path d="M119 34L140 35" stroke="#f4d189" strokeWidth="3" strokeLinecap="round"/>
            <rect x="103" y="46" width="18" height="17" rx="2" fill="#2677bf" transform="rotate(-10 112 54)"/>
            <path d="M112 44V63M103 54H121" stroke="#ffd679" strokeWidth="2.5"/>
            <path d="M141 83Q132 72 135 57Q137 43 153 43Q169 43 175 57L180 70L168 86Z" fill="#d92e3d" stroke="#9e2331" strokeWidth="1.8"/>
            <path d="M139 70Q153 77 176 69L179 76Q157 86 138 77Z" fill="#222b37"/>
            <rect x="154" y="73" width="10" height="7" rx="1" fill="#f5c35f"/>
            <circle cx="155" cy="37" r="13" fill="#ffd7b6"/>
            <path d="M143 39Q146 49 156 50Q164 50 168 41Q171 48 166 53Q156 62 148 53Q143 49 141 44Z" fill="#fff"/>
            <path d="M149 42Q155 38 160 42Q165 39 168 42" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none"/>
            <circle cx="163" cy="36" r="1.6" fill="#3c2931"/>
            <circle cx="168" cy="40" r="2.6" fill="#f1ae93"/>
            <path d="M141 33Q140 17 153 13Q163 10 171 19L178 25L173 32L166 25L166 34Z" fill="#e33d48" stroke="#a92738" strokeWidth="1.4"/>
            <rect x="139" y="29" width="29" height="7" rx="3.5" fill="#fff" stroke="#e0e6ef"/>
            <circle cx="178" cy="26" r="5" fill="#fff" stroke="#e0e6ef"/>
            <path d="M165 58Q181 68 191 61" stroke="#d92e3d" strokeWidth="10" strokeLinecap="round" fill="none"/>
            <circle cx="192" cy="61" r="5.5" fill="#fff"/>
            <path d="M92 70Q114 84 163 82Q189 81 198 65Q208 58 213 68Q209 91 188 99Q146 111 107 99Q91 94 87 79Z" fill="#c5273d" stroke="#861e35" strokeWidth="2"/>
            <path d="M91 76Q127 97 175 90Q201 86 207 67" stroke="#ffcc65" strokeWidth="3.4" fill="none" strokeLinecap="round"/>
            <path d="M114 100L111 114M177 100L174 114M104 116H193Q213 116 214 105Q214 100 209 101" stroke="#e7b64f" strokeWidth="4.4" fill="none" strokeLinecap="round"/>
            <path d="M111 90Q145 106 183 94" stroke="#ef6470" strokeWidth="2" fill="none" strokeLinecap="round"/>
          </g>
        </svg>
      </div>
    </div>
  );
}

export function SnowflakeIcon({ className = "" }: { className?: string }) {
  if (!useContext(HolidayContext)) return null;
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
  if (!useContext(HolidayContext)) return null;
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
  if (!useContext(HolidayContext)) return null;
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
  if (!useContext(HolidayContext)) return null;
  return (
    <section className={styles.giftStrip} aria-label="Idées cadeaux">
      <span className={styles.garland} aria-hidden="true">
        {Array.from({length: 16}, (_, i) => <i key={i} style={{animationDelay: -i * .71 + "s"}}/>)}
      </span>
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
