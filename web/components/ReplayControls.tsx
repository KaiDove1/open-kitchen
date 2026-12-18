// Play/pause, restart, speed buttons and a scrubber. Controlled: the page owns the clock.
import { REPLAY_SPEEDS, REPLAY_TEXT, type ReplaySpeed } from "@/lib/contracts/replay";
import styles from "./ReplayControls.module.css";

type Props = {
  playing: boolean;
  speed: ReplaySpeed;
  t: number;
  durationMs: number;
  onPlayPause: () => void;
  onRestart: () => void;
  onSpeed: (s: ReplaySpeed) => void;
  onSeek: (t: number) => void;
};

export default function ReplayControls({ playing, speed, t, durationMs, onPlayPause, onRestart, onSpeed, onSeek }: Props) {
  return (
    <div className={styles.controls}>
      <button type="button" className={styles.btn} data-testid="replay-play" onClick={onPlayPause}>
        {playing ? REPLAY_TEXT.pause : REPLAY_TEXT.play}
      </button>
      <button type="button" className={styles.btn} data-testid="replay-restart" onClick={onRestart}>
        {REPLAY_TEXT.restart}
      </button>
      <div role="group" aria-label={REPLAY_TEXT.speedLabel} className={styles.speeds}>
        <span>{REPLAY_TEXT.speedLabel}</span>
        {REPLAY_SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            className={styles.btn}
            data-testid={`replay-speed-${s}`}
            aria-pressed={s === speed}
            onClick={() => onSpeed(s)}
          >
            {s}x
          </button>
        ))}
      </div>
      <input
        type="range"
        className={styles.scrub}
        data-testid="replay-scrubber"
        aria-label={REPLAY_TEXT.scrubberLabel}
        min={0}
        max={Math.max(durationMs, 0)}
        step={1}
        value={Math.min(t, durationMs)}
        disabled={durationMs <= 0}
        onChange={(e) => onSeek(Number(e.target.value))}
        onKeyDown={(e) => {
          // step={1} keeps End and dragging exact, but would make each arrow press 1 ms.
          // So arrows and Page keys jump by about 1% of the mission instead (min 1 s).
          const stepMs = Math.max(1000, Math.round(durationMs / 100));
          const jump: Record<string, number> = {
            ArrowLeft: -stepMs, ArrowDown: -stepMs, ArrowRight: stepMs, ArrowUp: stepMs,
            PageDown: -10 * stepMs, PageUp: 10 * stepMs,
          };
          if (!Object.hasOwn(jump, e.key)) return;
          e.preventDefault();
          onSeek(Math.min(durationMs, Math.max(0, t + jump[e.key])));
        }}
      />
    </div>
  );
}
