import { useEffect, type RefObject } from "react";
import { CAFE_CLOCK, cafeClockTextFrom, easternClock } from "@/lib/contracts/cafe";

function setIfChanged(el: HTMLElement, name: string, value: string) {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

export function useClockAttr(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const write = () => {
      const el = ref.current;
      if (!el) return;
      const eastern = easternClock(new Date());
      setIfChanged(el, CAFE_CLOCK.testAttr, cafeClockTextFrom(eastern));
      setIfChanged(el, CAFE_CLOCK.zoneAttr, eastern.zone);
    };
    write();
    const id = window.setInterval(write, CAFE_CLOCK.tickMs);
    return () => window.clearInterval(id);
  }, [ref]);
}
