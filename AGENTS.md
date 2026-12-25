# Race Manager — Agent Rules (`AGENTS.md`)

## Tech Stack
- **UI:** React 19, React Router DOM 7, CSS custom properties (`src/styles/`)
- **State:** Zustand 5 (`src/store/`)
- **3D:** Three.js (`src/three/`) — only in Laboratory / car viewport
- **Build / Quality:** Vite 8 (`vite-plugin-pwa`), `oxlint`, Node built-in test runner (`node --test`)

## Commands
- Dev server: `npm run dev` (note: check port if another Vite app uses `5173`/`5174`)
- Lint: `npm run lint` *(must pass with 0 warnings and 0 errors)*
- Test: `npm test` *(runs `node --test tests/*.test.js`)*
- Build: `npm run build` *(outputs to `dist/` with PWA service worker)*

## Team Ownership Boundaries (Hard Rules)
- **Active Scope (Team Principal focus):**
  - **Area Overview:** `src/pages/Dashboard/components/TeamWeekendStrip.jsx`, `src/pages/TeamHQ/TeamHQPage.jsx`
  - **Area Lab:** `src/pages/TeamHQ/components/RdWorkbenchTab.jsx`, `CustomerPartsPanel.jsx`, `DesignDiagnosisCard.jsx`, `src/engine/rdDesignEngine.js`
  - **Area Live Race:** `src/pages/Dashboard/components/LiveRaceControl.jsx`, `PostRaceSummary.jsx`, `src/pages/TeamHQ/components/CarSetupCard.jsx`
  - **Side Area:** `StandingsSpecsPage.jsx`, `StandingsPage.jsx`, `CarDriverSpecsPage.jsx`, `TeamSponsorsTab.jsx`, `PoliticsGreyAreaTab.jsx`, `FinancePage.jsx`
  - **Main Menu:** `src/pages/MainMenu/MainMenuPage.jsx`, `RolePickerPanel.jsx`, `MainMenuHero.jsx`
- **Out of Scope — DO NOT MODIFY unless explicitly asked (teammate's area):**
  - `src/pages/TeamHQ/components/DriversContractTab.jsx`
  - `src/pages/TeamHQ/components/TeamAcademyTab.jsx`

## Visual & Anti-Slop Conventions
Follow **Stage (*Panggung*) vs Workspace (*Ruang Kerja*)** separation (`stage-workspace-plan.md` & `design.md`):

- **Stage (`.rm-stage-panel`)** — *Main Menu, Overview Hero, Post-Race Podium*:
  - Base `#0b0b10` with subtle radial spotlight in team accent color (`--thq-team-accent` / `--podium-winner-color`).
  - Asymmetric frame (`border-radius: 2px 14px 2px 2px`), `--font-display` uppercase headings, giant watermark numbers (`OVR`, `01`/`02`/`03`).
  - One-shot entrance animations only (~450–650ms). **No infinite floating/bobbing idle animations.**
- **Workspace (`.rm-work-panel`)** — *Lab, Live Race Controls, Side Area*:
  - Flat `#12121a`, uniform `1px solid rgba(255, 255, 255, 0.08)`, `border-radius: 2px`.
  - **NO `border-left: 3px`** colored accent bars on cards/panels.
  - **NO `backdrop-filter: blur`**, **NO decorative drop shadows**, **NO `9999px` capsule pills** on tabs/cards/buttons.
- **Navigation:** **Minimalist Pit-Wall** style — no full capsules or liquid-glass sliding pills; thin red vertical/top/bottom indicator strips (`2px`–`3px`).
- **Typography:** Minimum `12px` for UI text, `11px` only for micro labels/metadata (never `9px`–`10px`). Always use `font-variant-numeric: tabular-nums` for ratings, gaps, laps, and money.
- **Inline Styles:** Prefer CSS classes (`.rm-*` / `.rm-u-*` in `src/styles/dashboard.css`) over static inline `style={{}}`. Reserve inline styles strictly for dynamic runtime values (e.g., `teamColor`, computed percentages, CSS variables).
- **Accessibility & Assets:**
  - Always guard animations inside `@media (prefers-reduced-motion: reduce)`.
  - Use WebP (not PNG) for large car raster assets in `public/assets/`.
  - Keep `#E10600` scarce: reserve for primary CTAs, active nav strips, live indicators, and critical alerts.

## Project Map (Selective Context Loading)
Load only the files relevant to the current task:
- `design.md` — design tokens, colors, border system
- `stage-workspace-plan.md` — Stage vs Workspace architecture & rollout phases
- `audit.md` — UX audit findings & 12-day Team Principal plan
- `overview-plan.md` — Area Overview details
- `sidearea-plan.md` — Side Area details
- `src/components/layout/teamHqTabs.js` — Team Principal tab config & labels
- `src/engine/rdDesignEngine.js` — `RD_STANDARD_PRESETS_BY_DEPT` (Standard/Advance R&D mode registry; prefer improving existing mode over adding new toggles)

## Verification & Workflow Rules
- Check existing helpers/patterns before creating new ones (e.g., `formatCurrency`, `formatCompactCurrency`, `formatTimeGap`, `formatPreciseLapTime` in `src/utils/formatters.js`). Note: `formatTimeGap` already includes a leading `+`.
- After meaningful edits, run:
  1. `npm run lint` (0 warnings, 0 errors)
  2. `npm test` (all suites passing)
  3. `npm run build` (clean Vite + PWA build)
- Never commit changes unless the user explicitly asks.
