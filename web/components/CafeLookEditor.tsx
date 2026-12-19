"use client";
import { useEffect, useRef } from "react";
import {
  CAFE_LOOK_FIELDS,
  CAFE_LOOK_FIELD_LABELS,
  CAFE_LOOK_OPTIONS,
  CAFE_LOOK_TEST_IDS,
  CAFE_LOOK_TEXT,
  cafeLookFieldTestId,
  cafeLookOptionLabel,
  type CafeAppearance,
  type CafeLookEditorProps,
  type CafeLookField,
} from "@/lib/contracts/cafeLook";
import { cafeRoleDotStyle } from "./cafeStatus";
import { cafeUiVars } from "./cafeUiVars";
import styles from "./CafeLookEditor.module.css";

export default function CafeLookEditor({ role, label, defaults, override, onChange, onReset, onClose }: CafeLookEditorProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const current: CafeAppearance = { ...defaults, ...override };

  return (
    <section
      className={styles.panel}
      style={cafeUiVars}
      aria-labelledby="cafe-look-heading"
      data-testid={CAFE_LOOK_TEST_IDS.editor}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div className={styles.head}>
        <span className={styles.dot} style={cafeRoleDotStyle(role)} />
        <h3 id="cafe-look-heading" ref={headingRef} tabIndex={-1} className={styles.title}>
          {CAFE_LOOK_TEXT.heading(label)}
        </h3>
      </div>
      <p className={styles.note}>{CAFE_LOOK_TEXT.note}</p>
      <div className={styles.fields}>
        {CAFE_LOOK_FIELDS.map((field) => (
          <label key={field} className={styles.field}>
            {CAFE_LOOK_FIELD_LABELS[field]}
            <select
              className={styles.select}
              value={current[field]}
              data-testid={cafeLookFieldTestId(field)}
              onChange={(e) => onChange(field, e.target.value as CafeAppearance[CafeLookField])}
            >
              {CAFE_LOOK_OPTIONS[field].map((option) => (
                <option key={option} value={option}>
                  {cafeLookOptionLabel(option)}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className={styles.buttons}>
        <button type="button" className={styles.button} data-testid={CAFE_LOOK_TEST_IDS.reset} onClick={onReset}>
          {CAFE_LOOK_TEXT.reset}
        </button>
        <button type="button" className={styles.button} data-testid={CAFE_LOOK_TEST_IDS.close} onClick={onClose}>
          {CAFE_LOOK_TEXT.close}
        </button>
      </div>
    </section>
  );
}
