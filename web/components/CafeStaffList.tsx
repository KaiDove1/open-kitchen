"use client";
// The staff list beside the 3D room: the room's text equivalent. One button per character, in words.
import { memo } from "react";
import {
  CAFE_TEST_IDS,
  CAFE_TEXT,
  cafeHandoffText,
  cafeStaffLine,
  cafeStaffTestId,
  type CafeRole,
  type CafeStaffListProps,
} from "@/lib/contracts/cafe";
import { CAFE_MENU_TEXT, cafeMenuLabel, cafeStaffActionsTestId } from "@/lib/contracts/cafeMenu";
import styles from "./CafeStaffList.module.css";

function CafeStaffList({ characters, handoff, selected, onSelect, menuFor, onOpenMenu }: CafeStaffListProps) {
  const openFrom = (role: CafeRole, button: HTMLElement) => {
    const box = button.getBoundingClientRect();
    onOpenMenu?.({ role, clientX: box.left, clientY: box.bottom, opener: "staff-list" });
  };

  const onRowKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, role: CafeRole) => {
    if (!onOpenMenu) return;
    const wantsMenu = e.key === "ContextMenu" || (e.shiftKey && e.key === "F10");
    if (!wantsMenu) return;
    e.preventDefault();
    openFrom(role, e.currentTarget);
  };

  return (
    <section className={styles.wrap} data-testid={CAFE_TEST_IDS.staffList} aria-labelledby="cafe-staff-heading">
      <h2 id="cafe-staff-heading" className={styles.heading}>
        {CAFE_TEXT.staffHeading}
      </h2>
      <p className={styles.note}>{CAFE_TEXT.staffNote}</p>
      <ul className={styles.list}>
        {characters.map((c) => (
          <li key={c.role} className={styles.row}>
            <button
              type="button"
              className={`${styles.item} ${c.errored ? styles.errored : ""}`}
              data-testid={cafeStaffTestId(c.role)}
              aria-pressed={selected === c.role}
              onClick={() => onSelect(c.role)}
              onKeyDown={(e) => onRowKeyDown(e, c.role)}
            >
              {cafeStaffLine(c)}
            </button>
            {onOpenMenu && (
              <button
                type="button"
                className={styles.actions}
                aria-label={cafeMenuLabel(c.label)}
                aria-haspopup="menu"
                aria-expanded={menuFor === c.role}
                data-testid={cafeStaffActionsTestId(c.role)}
                onClick={(e) => openFrom(c.role, e.currentTarget)}
              >
                {CAFE_MENU_TEXT.staffActions}
              </button>
            )}
          </li>
        ))}
      </ul>
      {handoff && (
        <p className={styles.handoff} data-testid={CAFE_TEST_IDS.handoff}>
          {cafeHandoffText(handoff)}
        </p>
      )}
    </section>
  );
}

export default memo(CafeStaffList);
