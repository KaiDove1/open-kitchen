# web

The Next.js app (TypeScript, App Router). Ops view first (step 4), cafe view later (step 12).

- `/` home page, will become the ops view
- `/cafe` 3D cafe view (React Three Fiber): a pixel-retro coffee shop with the 10 cafe staff at their tables.
  Query options: `?state=idle|working`, `?agent=<role>`, `?stats` (draw calls).
- `/cafe/prototype` one agent, to try the blueprint effects.
- Dev only (404 in production): `/crew` (live build-crew map), `/cafe/room/concepts` (four room concepts).

Tests: `npm test` (type check, unit tests, headless Playwright tests; needs `npm run dev` running).
`npm run test:perf` is the manual fps check: it opens a real browser window, so run it by hand only.
See `docs/WEB.md` section 6.

Run it:

```powershell
cd web
npm install
npm run dev
```

Then open http://localhost:3000/cafe.
