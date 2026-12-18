import type { CafeCharacterActionId } from "@/lib/contracts/cafeMenu";

const common = {
  width: 16,
  height: 16,
  viewBox: "0 0 16 16",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
  focusable: false,
} as const;

export function CafeActionIcon({ id }: { id: CafeCharacterActionId }) {
  if (id === "details") {
    return (
      <svg {...common}>
        <rect x="2.5" y="2.5" width="11" height="11" rx="2" />
        <path d="M5.5 6h5M5.5 8.5h5M5.5 11h3" />
      </svg>
    );
  }
  if (id === "send_off") {
    return (
      <svg {...common}>
        <path d="M2.5 8h8.5M8 4.5 11.5 8 8 11.5" />
        <path d="M13.5 3v10" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M2.5 5h6M11.5 5h2M2.5 11h2M7.5 11h6" />
      <circle cx="10" cy="5" r="1.5" />
      <circle cx="6" cy="11" r="1.5" />
    </svg>
  );
}

export function CafeCloseIcon() {
  return (
    <svg {...common}>
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  );
}
