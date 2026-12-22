"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CafeFrame } from "@/lib/contracts/cafe";
import { cafeFrameAt } from "@/lib/cafe/cafeTimeline";
import { buildIdleDay, loopTime } from "@/lib/cafe/idleDay";
import { visibleCount } from "@/lib/replay/timeline";

export function useIdleDay(): { frame: CafeFrame; tRef: { current: number } } {
  const day = useMemo(() => buildIdleDay(), []);
  const tRef = useRef(0);
  const pendingT = useRef<number | null>(null);
  const [frame, setFrame] = useState<CafeFrame>(() => cafeFrameAt(day.cafe, 0));

  useLayoutEffect(() => {
    if (pendingT.current === null) return;
    tRef.current = pendingT.current;
    pendingT.current = null;
  }, [frame]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = performance.now();
    let shown = visibleCount(day.cafe, 0);
    let raf = 0;
    const tick = (now: number) => {
      const t = loopTime(now - start, day.loopMs);
      if (pendingT.current !== null) {
        pendingT.current = t;
      } else {
        const count = visibleCount(day.cafe, t);
        if (count !== shown) {
          shown = count;
          pendingT.current = t;
          setFrame(cafeFrameAt(day.cafe, t));
        } else {
          tRef.current = t;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [day]);

  return { frame, tRef };
}
