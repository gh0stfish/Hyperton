import type { AvatarSpec } from "../helpers/comicAvatar";
import { ComicAvatar } from "./ComicAvatar";
import styles from "./PortraitFrame.module.css";

interface PortraitFrameProps {
  spec: AvatarSpec;
  /** Accessible name, e.g. "Portrait of Maya". */
  label: string;
  size?: number;
  variant?: "default" | "bold" | "bare" | "round";
  crop?: "bust" | "face";
}

/** A comic portrait inside the standard ink frame. Every portrait component in the game renders through this. */
export function PortraitFrame({ spec, label, size = 56, variant = "default", crop }: PortraitFrameProps) {
  const cls = [styles.frame, variant !== "default" ? styles[variant] : ""].filter(Boolean).join(" ");
  return (
    <span className={cls} style={{ width: size, height: size }} role="img" aria-label={label}>
      <ComicAvatar spec={spec} size={size} className={styles.art} crop={crop} />
    </span>
  );
}
