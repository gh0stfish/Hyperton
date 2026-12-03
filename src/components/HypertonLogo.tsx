import type { CSSProperties } from "react";
import styles from "./HypertonLogo.module.css";

interface HypertonLogoProps {
  /** Pixel size of the speech-bubble mark; the lettering scales with it. */
  size?: number;
  layout?: "horizontal" | "stacked";
  /** Show only the speech-bubble mark, without the HYPERTON lettering. */
  markOnly?: boolean;
  /** Pop-in entrance, then a gentle bob and a flickering lightning bolt. */
  animated?: boolean;
  className?: string;
}

const BUBBLE = "M16 12 H104 Q114 12 114 22 V78 Q114 88 104 88 H54 L28 114 L34 88 H16 Q6 88 6 78 V22 Q6 12 16 12 Z";

/**
 * Hyperton logo: a comic speech bubble (everyday life) holding an "H" whose crossbar is a
 * lightning slash (the extraordinary). Colours come from the theme tokens, so it follows dark/light mode.
 */
export function HypertonLogo({ size = 64, layout = "horizontal", markOnly = false, animated = false, className }: HypertonLogoProps) {
  const classes = [styles.logo, styles[layout], animated ? styles.animated : "", className ?? ""].filter(Boolean).join(" ");
  return (
    <span className={classes} style={{ "--logo-size": `${size}px` } as CSSProperties}>
      <svg className={styles.mark} viewBox="0 0 124 124" width={size} height={size} aria-hidden="true" focusable="false">
        <path d={BUBBLE} transform="translate(7 7)" className={styles.shadow} />
        <path d={BUBBLE} className={styles.bubble} />
        <polygon points="26,26 44,26 44,74 26,74" className={styles.bar} />
        <polygon points="68,26 86,26 86,74 68,74" className={styles.bar} />
        <polygon points="44,54 68,32 68,48 44,70" className={styles.bolt} />
      </svg>
      {!markOnly && <span className={styles.word}>HYPERTON</span>}
    </span>
  );
}