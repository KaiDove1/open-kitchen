// The replay map: inline SVG outline of Virginia and DC with one pin per lead. Props are plain data, so the
// cafe view can use it too. Pins are city level; hollow = approximate; faded = merged away as a duplicate.
import type { PinState, PlacedPin } from "@/lib/contracts/replay";
import { REPLAY_TEXT } from "@/lib/contracts/replay";
import { MAP, outlinePath } from "@/lib/replay/map";
import { replayMapColor } from "@/lib/theme";
import styles from "./ReplayMap.module.css";

export type MapPin = { pin: PlacedPin; state: PinState };

export default function ReplayMap({ pins }: { pins: MapPin[] }) {
  const onMap = pins.filter((p) => p.pin.placement !== "off_map" && p.pin.x !== null && p.pin.y !== null);
  const offMap = pins.filter((p) => p.pin.placement === "off_map" && p.state !== "hidden");
  return (
    <section aria-label="Map of leads" className={styles.wrap}>
      <svg
        viewBox={`0 0 ${MAP.width} ${MAP.height}`}
        role="img"
        aria-label={REPLAY_TEXT.mapLabel}
        className={styles.svg}
        data-testid="replay-map"
      >
        <title>{REPLAY_TEXT.mapLabel}</title>
        <path d={outlinePath("virginia")} fill={replayMapColor.land} stroke={replayMapColor.outline} strokeWidth={1.5} />
        <path d={outlinePath("dc")} fill={replayMapColor.land} stroke={replayMapColor.outline} strokeWidth={1.5} />
        {onMap.map(({ pin, state }) => {
          const hollow = pin.placement === "approximate";
          const color = hollow ? replayMapColor.pinApproximate : replayMapColor.pin;
          return (
            <circle
              key={pin.findingId}
              data-testid="replay-pin"
              data-finding-id={pin.findingId}
              data-state={state}
              data-placement={pin.placement}
              cx={pin.x ?? 0}
              cy={pin.y ?? 0}
              r={6}
              fill={hollow ? "none" : color}
              stroke={color}
              strokeWidth={2}
              opacity={state === "hidden" ? 0 : state === "faded" ? replayMapColor.fadedOpacity : 1}
              visibility={state === "hidden" ? "hidden" : "visible"}
            >
              <title>
                {pin.title} ({pin.cityLabel ?? "no city"}
                {hollow ? `, ${REPLAY_TEXT.approximate}` : ""})
              </title>
            </circle>
          );
        })}
      </svg>
      <ul className={styles.legend}>
        <li>{REPLAY_TEXT.pinsCityLevel}</li>
        <li>{REPLAY_TEXT.approximateLegend}</li>
        <li>{REPLAY_TEXT.mergedLegend}</li>
        <li data-testid="replay-outline-approximate">{REPLAY_TEXT.outlineApproximate}</li>
      </ul>
      {offMap.length > 0 && (
        <div data-testid="replay-not-on-map">
          <h2 className={styles.h3}>{REPLAY_TEXT.notOnMapHeading}</h2>
          <ul>
            {offMap.map(({ pin, state }) => (
              <li key={pin.findingId} data-testid="replay-off-map-pin" data-state={state}>
                {pin.title}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
