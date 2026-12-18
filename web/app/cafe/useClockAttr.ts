import { useEffect, type RefObject } from "react";
import { CAFE_CLOCK, cafeClockText } from "@/lib/contracts/cafe";

export function useClockAttr(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const write = () => {
      const el = ref.current;
      if (!el) return;
      const text = cafeClockText(new Date());
      if (el.getAttribute(CAFE_CLOCK.testAttr) !== text) el.setAttribute(CAFE_CLOCK.testAttr, text);
    };
    write();
    const id = window.setInterval(write, CAFE_CLOCK.tickMs);
    return () => window.clearInterval(id);
  }, [ref]);
}
