"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  CAFE_MENU_KEYS,
  CAFE_MENU_TEST_IDS,
  cafeMenuItemTestId,
  cafeMenuLabel,
  type CafeCharacterMenuProps,
} from "@/lib/contracts/cafeMenu";
import { CafeActionIcon } from "./CafeIcons";
import { cafeUiVars } from "./cafeUiVars";
import { cafeDotStyle, type CafeStatusPill } from "./cafeStatus";
import styles from "./CafeCharacterMenu.module.css";

const ACTION_HINTS = {
  details: "Task, last stop and recent events",
  send_off: "Start a mission from here",
  configure: "Change hair, outfit and build",
} as const;

type MenuExtras = { status?: CafeStatusPill; dotColor?: string };

const EDGE_PX = 8;

export default function CafeCharacterMenu({
  request,
  label,
  actions,
  onAction,
  onClose,
  status,
  dotColor,
}: CafeCharacterMenuProps & MenuExtras) {
  const menuRef = useRef<HTMLUListElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [position, setPosition] = useState({ left: request.clientX, top: request.clientY });

  const enabledIndexes = actions.flatMap((a, i) => (a.disabledReason === null ? [i] : []));

  useLayoutEffect(() => {
    const active = document.activeElement;
    if (!returnFocusRef.current && active instanceof HTMLElement && !menuRef.current?.contains(active)) {
      returnFocusRef.current = active;
    }
    const menuEl = menuRef.current;
    if (!menuEl) return;
    const left = Math.max(EDGE_PX, Math.min(request.clientX, window.innerWidth - menuEl.offsetWidth - EDGE_PX));
    const top = Math.max(EDGE_PX, Math.min(request.clientY, window.innerHeight - menuEl.offsetHeight - EDGE_PX));
    setPosition({ left, top });
  }, [request.clientX, request.clientY]);

  const firstEnabled = enabledIndexes[0];

  useEffect(() => {
    if (firstEnabled !== undefined) itemRefs.current[firstEnabled]?.focus();
    else menuRef.current?.focus();
  }, [firstEnabled]);

  useEffect(() => {
    const closeIfOutside = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) onClose();
    };
    const closeOnScroll = () => onClose();
    document.addEventListener("pointerdown", closeIfOutside, true);
    window.addEventListener("scroll", closeOnScroll, true);
    window.addEventListener("resize", closeOnScroll);
    return () => {
      document.removeEventListener("pointerdown", closeIfOutside, true);
      window.removeEventListener("scroll", closeOnScroll, true);
      window.removeEventListener("resize", closeOnScroll);
    };
  }, [onClose]);

  const closeAndReturn = () => {
    const target = returnFocusRef.current;
    onClose();
    if (target && document.contains(target)) target.focus();
  };

  const focusAt = (slot: number) => {
    const index = enabledIndexes[(slot + enabledIndexes.length) % enabledIndexes.length];
    if (index !== undefined) itemRefs.current[index]?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const current = enabledIndexes.indexOf(itemRefs.current.findIndex((el) => el === document.activeElement));
    if (e.key === CAFE_MENU_KEYS.next) {
      e.preventDefault();
      focusAt(current + 1);
    } else if (e.key === CAFE_MENU_KEYS.previous) {
      e.preventDefault();
      focusAt(current < 0 ? -1 : current - 1);
    } else if (e.key === CAFE_MENU_KEYS.first) {
      e.preventDefault();
      focusAt(0);
    } else if (e.key === CAFE_MENU_KEYS.last) {
      e.preventDefault();
      focusAt(-1);
    } else if (e.key === CAFE_MENU_KEYS.close) {
      e.preventDefault();
      e.stopPropagation();
      closeAndReturn();
    } else if (e.key === "Tab") {
      onClose();
    }
  };

  return (
    <ul
      ref={menuRef}
      role="menu"
      tabIndex={-1}
      aria-label={cafeMenuLabel(label)}
      data-testid={CAFE_MENU_TEST_IDS.menu}
      className={styles.menu}
      style={{ ...cafeUiVars, left: position.left, top: position.top }}
      onKeyDown={onKeyDown}
    >
      <li role="none" className={styles.head}>
        <span className={styles.dot} style={cafeDotStyle(dotColor ?? "#8a8a96")} />
        <span className={styles.name}>{label}</span>
        {status && (
          <span className={styles.pill}>
            <span className={styles.pillDot} style={{ background: status.color }} />
            {status.text}
          </span>
        )}
      </li>
      {actions.map((action, i) => {
        const disabled = action.disabledReason !== null;
        return (
          <li key={action.id} role="none">
            <button
              ref={(el) => {
                itemRefs.current[i] = el;
              }}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className={styles.item}
              aria-disabled={disabled}
              data-testid={cafeMenuItemTestId(action.id)}
              onClick={() => {
                if (disabled) return;
                onAction(request.role, action.id);
                onClose();
              }}
            >
              <span className={styles.icon}>
                <CafeActionIcon id={action.id} />
              </span>
              <span className={styles.text}>
                <span className={styles.label}>{action.label}</span>
                <span className={styles.hint}>{action.disabledReason ?? ACTION_HINTS[action.id]}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
