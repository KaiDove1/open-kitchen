// Helpers for "no forecast cup number appears inside the letter" checks.
import type { Page } from "@playwright/test";

const MONTHS = "Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec";

// Whole numbers in the text, after removing prices ($4.50), ISO dates (2027-05-02) and dates like "May 12, 2027" or "12 May".
export function plainNumbers(text: string): string[] {
  const stripped = text
    .replace(/\$\s?\d[\d,]*(\.\d+)?/g, " ")
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, " ")
    .replace(new RegExp(`\\b(${MONTHS})[a-z]*\\.?\\s+\\d{1,2}(st|nd|rd|th)?(,?\\s+\\d{4})?`, "gi"), " ")
    .replace(new RegExp(`\\b\\d{1,2}(st|nd|rd|th)?\\s+(${MONTHS})[a-z]*\\.?(,?\\s+\\d{4})?`, "gi"), " ");
  return stripped.match(/\b\d+\b/g) ?? [];
}

// Every whole-number cup value in every forecast-row cell and the total row.
export async function forecastCups(page: Page): Promise<string[]> {
  const cells = await page.locator('[data-testid="forecast-row"] td, [data-testid="forecast-total"] td').allTextContents();
  return [...new Set(cells.map((c) => c.trim()).filter((c) => /^\d+$/.test(c)))];
}

// Cups that also appear as a whole number in the letter text (empty list = no leak).
export async function cupsLeakedIntoLetter(page: Page): Promise<{ cups: string[]; leaked: string[] }> {
  const cups = await forecastCups(page);
  const letter = (await page.getByTestId("draft-text").textContent()) ?? "";
  const inLetter = new Set(plainNumbers(letter));
  return { cups, leaked: cups.filter((c) => inLetter.has(c)) };
}
