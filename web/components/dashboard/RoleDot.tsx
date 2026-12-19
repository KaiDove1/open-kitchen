import styles from "./dashboard.module.css";

export default function RoleDot({ color, pulse = false, size = 10 }: { color: string; pulse?: boolean; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className={`${styles.dot} ${pulse ? styles.dotPulse : ""}`}
      style={{ background: color, width: size, height: size, color }}
    />
  );
}
