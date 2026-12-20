import { AppIcon, type AppIconName } from "./app-icon";
import styles from "./account-empty-state.module.css";

/** Compact empty state for account pages: line icon, short text, one CTA. */
export function AccountEmptyState({
  icon,
  title,
  text,
  ctaHref,
  ctaLabel,
}: {
  icon: AppIconName;
  title: string;
  text: string;
  ctaHref?: string;
  ctaLabel?: string;
}) {
  return (
    <section className={styles.empty}>
      <span className={styles.icon} aria-hidden="true">
        <AppIcon name={icon} />
      </span>
      <h2>{title}</h2>
      <p>{text}</p>
      {ctaHref && ctaLabel && (
        <a className={styles.cta} href={ctaHref}>
          {ctaLabel}
        </a>
      )}
    </section>
  );
}
