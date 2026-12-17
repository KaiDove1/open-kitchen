"use client";
// The staff list beside the 3D room: the room's text equivalent. One button per character, in words.
import { memo } from "react";
import {
  CAFE_TEST_IDS,
  CAFE_TEXT,
  cafeHandoffText,
  cafeStaffLine,
  cafeStaffTestId,
  type CafeStaffListProps,
} from "@/lib/contracts/cafe";
import styles from "./CafeStaffList.module.css";

function CafeStaffList({ characters, handoff, selected, onSelect }: CafeStaffListProps) {
  return (
    <section className={styles.wrap} data-testid={CAFE_TEST_IDS.staffList} aria-labelledby="cafe-staff-heading">
      <h2 id="cafe-staff-heading" className={styles.heading}>
        {CAFE_TEXT.staffHeading}
      </h2>
      <p className={styles.note}>{CAFE_TEXT.staffNote}</p>
      <ul className={styles.list}>
        {characters.map((c) => (
          <li key={c.role}>
            <button
              type="button"
              className={`${styles.item} ${c.errored ? styles.errored : ""}`}
              data-testid={cafeStaffTestId(c.role)}
              aria-pressed={selected === c.role}
              onClick={() => onSelect(c.role)}
            >
              {cafeStaffLine(c)}
            </button>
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
