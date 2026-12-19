# Accessibility and performance audit (2026-12-19)

By `web-qa`. Pages: `/demo`, `/demo?view=cafe`, `/cafe` (both art modes) and the ops view `/ops`, plus `/`.
Nothing in the app was changed. Demo data only.

## How it was measured
- Machine: Windows 11, Intel i7-13700K, 32 GB, Chromium from Playwright 1.66.0, headless, 1280x800.
- WebGL: forced to SwiftShader (software rendering) with `--use-angle=swiftshader`. The numbers for frames per second
  therefore say what a machine with NO graphics card would get; Kai's laptop will be faster. Treat fps as a floor.
- Two servers, both mine, both stopped afterwards: `next dev` on 127.0.0.1:3107 (JS is unminified, so the dev byte counts
  are only for comparison) and `next build` + `next start` on 127.0.0.1:3108 with `DATABASE_URL` pointing nowhere
  (the production numbers below).
- APIs used: `PerformanceObserver` for `largest-contentful-paint` and `longtask`, CDP `Network.loadingFinished` for
  transferred bytes (encoded, scripts split out), `requestAnimationFrame` deltas for 5 s for fps.
- No `@axe-core/playwright` is installed (and no package was installed). Used instead: DOM checks run in the page
  (accessible names, headings, ids, landmarks, target size, computed contrast of every visible text node, computed
  focus outline on 40 Tab presses), `getAnimations()` and the reduced-motion media query.
- One run per page after a cold start, 4 s settle (fps: next 5 s). Single runs vary; the first page of each batch
  includes cold-server and cold-browser cost.

## Performance numbers (production build, software WebGL)
| Page | Transferred, all | JS transferred (files) | LCP | Long tasks (count, total, longest) | CLS | Frame rate over 5 s (avg, p95 frame, worst frame) |
| --- | --- | --- | --- | --- | --- | --- |
| `/` | 236 KB | 172 KB (12) | 128 ms | 0 | 0 | n/a |
| `/demo` (list view) | 226 KB | 166 KB (10) | 136 to 380 ms warm (3996 ms on the very first, cold load) | 7, 606 ms, 137 ms | 0 | n/a |
| `/demo?view=cafe&art=line` | 493 KB | 434 KB (15) | 784 ms | 7, 1267 ms, 512 ms | 0 | 47.0 fps (21.3 ms, 33.4 ms, 50 ms) |
| `/demo?view=cafe&art=pixel` | 509 KB | 449 KB (16) | 80 ms | 3, 468 ms, 252 ms | 0 | 50.0 fps (20.0 ms, 33.4 ms, 33.4 ms) |
| `/cafe?art=line` | 504 KB | 445 KB (15) | 836 ms | 2, 382 ms, 324 ms | 0 | 36.4 fps (27.5 ms, 33.4 ms, 33.4 ms) |
| `/cafe?art=pixel` | 504 KB | 445 KB (15) | 612 ms | 1, 162 ms, 162 ms | 0 | 45.8 fps (21.8 ms, 33.4 ms, 33.5 ms) |
| `/ops` | 404 in production (as WEB.md section 5 requires) | | | | | |

Dev server, same pages, for comparison: JS 795 KB (`/`) to 1532 KB (`/demo?view=cafe&art=pixel`), `/cafe?art=line` 37.7 fps,
`/cafe?art=pixel` 47.6 fps, `/demo?view=cafe` 58.6 fps (line) and 51.6 fps (pixel).

Reading it:
- The first paint is fast everywhere. The cafe view adds about 270 KB of JS (three, r3f) that only the cafe view and
  `/cafe` download; `/demo` list view and `/` stay under 175 KB.
- The cafe canvases load and compile with a single long task of 160 to 520 ms. That is a visible freeze on a slow
  phone, but nothing in the first second blocks the text.
- `/cafe` line art is the slowest at 36 fps under software GL; not comparable to a real GPU. The pixel art and line art
  budgets in `docs/CAFE_VIEW.md` section 6 are about draw calls, which this audit did not re-measure (the existing
  `cafe-replay.spec.ts` gate owns that).
- Not measured: ops view performance (see the ops note below).

## Issues
Severity: high = blocks a user group, medium = clear defect, low = polish. Owners from `docs/WEB.md` section 1.

| # | Issue | Page | Severity | Owner | Suggested fix |
| --- | --- | --- | --- | --- | --- |
| 1 | The two buttons "Pixel art" and "Night lighting" show NO focus ring when reached by keyboard (outline `none`, no shadow). The same buttons on `/demo` do show one. | `/cafe` (both art modes) | high | `cafe-3d` (CafeView is theirs; or `web-ui` if the style comes from `LightSwitchButton` / `CafeArtButton`) | Give them the same `:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px }` rule the other buttons use |
| 2 | The page has TWO `h1` (the page heading and the player title "Replay: Demo: ..."). The existing `demo.spec.ts` asserts two, so it was known, but a screen reader lands on two top-level headings. | `/demo`, `/demo?view=cafe` | medium | `web-ui` | Make the player title an `h2` when `ReplayPlayer` is used under a page that already has an `h1` (a prop, or the page passes the level) |
| 3 | The canvas wrapper has `data-art` on `/demo` and on `/cafe?art=line`, but NOT on `/cafe?art=pixel`, where a different wrapper (label "3D view of the cafe room with 10 staff...") is used. The same page gives two different accessible descriptions depending on the art mode, and WEB.md says the wrapper carries `data-art`. | `/cafe?art=pixel` | low | `cafe-3d` | Use the same wrapper (and `data-art`) for both modes in `CafeView` |
| 4 | Toggle buttons are 18 px tall (58x18 and 93x18), below the 24x24 minimum of WCAG 2.2 criterion 2.5.8. On `/demo` the same buttons are 28 px tall and pass. | `/cafe` | medium | `cafe-3d` (same fix as 1) | Same padding as on `/demo` (28 px) |
| 5 | Links under 24 px tall: "Open the cafe view" 141x21, "Watch the demo replay" 169x21 (home), "Scoreboard" 83x17 (ops). | `/`, `/ops` | low | `web-ui` | `padding-block: 0.25rem` or `display: inline-block; min-height: 24px` |
| 6 | Every page has the same `<title>` "Open Kitchen". Someone with several tabs or a screen reader cannot tell `/demo`, `/cafe` and `/` apart. | all | low | `web-ui` for `/`, `/demo`, `/ops`; `cafe-3d` for `/cafe` | Add `export const metadata = { title: "Demo" }` etc. per page (the layout title template can add "Open Kitchen") |
| 7 | There is no `@media (prefers-reduced-motion)` rule in any global or component CSS. The 3D code reads the query (door snap, idle day), and the page-level CSS has no motion today (no CSS animations were running), so nothing is wrong now; it is a gap if CSS motion is added. | all | low | `web-ui` | Add one reduced-motion block to `globals.css` as a guard |
| 8 | On `/cafe` the only keyboard stops are the two buttons; there is no staff list, so a keyboard or screen-reader user gets only the canvas label. `/demo` has the staff list and Actions buttons. | `/cafe` | low | `cafe-3d` | Either say in the canvas label that the page has no controls, or link to `/demo` for the text version |
| 9 | JS for the cafe canvases: one 160 to 520 ms long task on mount (software GL; shader compile and scene build). | cafe view, `/cafe` | low | `cafe-3d` | Defer the first render a frame, or show a static "Loading the cafe" placeholder so the page does not look frozen |
| 10 | The cold first load of `/demo` had an LCP of 3996 ms (warm loads 136 to 380 ms, LCP element is the intro paragraph, so it is not an image or the canvas). Probably a cold browser plus cold server; repeat on a deployed host before treating it as real. | `/demo` | low | `web-ui` (to re-check) | Re-measure on the real host; no change yet |

## Checked and fine
- Every button, link and form field on `/`, `/demo`, `/demo?view=cafe`, `/cafe` has an accessible name; no image lacks
  `alt`; no duplicate ids; every page has `lang="en"`, one `main`, no skipped heading level.
- Contrast: 0 visible text nodes under 4.5:1 (3:1 for large text) on any page, computed from the real styles. Text on
  the 3D canvas is not covered by this (it is drawn by the canvas; the labels there are HTML and were checked).
- Keyboard: on `/demo?view=cafe` all 32 stops (view toggle, lighting, art, play, speeds, scrubber, 10 staff rows, 10
  Actions buttons) are reachable in a sensible order and show a focus ring.
- The canvas wrapper is `role="img"` with a long `aria-label` on every cafe page; the HTML staff list on `/demo` is the
  text equivalent.
- Reduced motion: every page loads with no console error under `prefers-reduced-motion: reduce`.
- No layout shift (CLS 0 everywhere in production; 0.014 on `/ops` in dev).
- No console errors on any public page in dev or production.

## The ops view (limited)
`/ops` returned 200 in dev, with the heading, `nav` and one `h2` correct. It is dev-only and its APIs refuse any host
that is not 127.0.0.1:3000 (403 "Wrong host", WEB.md section 4), and my worktree has no `.env.local`, so the mission
list could not load; the only console error on `/ops` is that 403. Contrast, names and heading order for `/ops` were
checked on that shell only; the list, the detail page and the new-mission form were not audited. Request: to audit the
ops view fully, run these specs with the main checkout's dev server on 3000 and the real database
(`PW_BASE_URL=http://127.0.0.1:3000`), and add `/ops` pages there.

## Package requests
`Request for web-architect: add @axe-core/playwright (pinned exactly, devDependency) so web-qa can run axe on every
public page; today web-qa only has hand-written DOM checks.`

## Specs added (all pass now)
`web/tests/a11y-basics.spec.ts`, 31 tests, run with `npm run test:e2e`. Six public page variants each get: lang, title,
one `main`, no duplicate ids; every button, link and field named; headings start at `h1` and never skip; no console
errors under reduced motion. Plus a labelled `role="img"` canvas wrapper on the four cafe variants, the toggles are
real buttons with `aria-pressed`, every keyboard stop on `/demo` cafe view shows a ring, and the staff rows and their
Actions buttons are reachable by keyboard. Not added (they fail today): one `h1` on `/demo` (issue 2), focus ring on
`/cafe` (issue 1), 24 px targets (issues 4, 5), `data-art` on `/cafe?art=pixel` (issue 3).
