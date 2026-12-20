# Perpetual calendar dialog on the workspace home

**Level**: standard
**Status**: implemented
**Created**: 2026-12-19
**Decision**: Port the untracked `PerpetualCalendar.vue` draft to a React component and open it from the workspace home date row, at the maintainer's request.

## Scope

The workspace home header shows the current solar date with the lunar date as text. Clicking that row now opens a perpetual calendar dialog: a month grid with solar term, festival, holiday and rest markers, a detail side panel for the selected day, year/month navigation, a holiday jump select and a back-to-today action. This change adds no server, database, persisted format, permission or plugin contract surface. The original `.vue` draft stays in the tree unimported until the maintainer removes it.

## Acceptance

- **AC-001**: The workspace home date row is an interactive control. Clicking it, or pressing Enter or Space while focused, opens the perpetual calendar dialog. Escape, the close button and clicking the shade close it through the shared dialog behavior.
- **AC-002**: The dialog renders the same calendar as the Vue draft: six week rows starting Monday, weekday headers, per-day solar number with term/festival/month description, rest and holiday markers (休/班), year input, month select, holiday jump select and back-to-today. Selecting a day updates the side panel with the lunar date, gan-zhi, zodiac, festivals and yi/ji lists. The month and holiday selects navigate the grid; back-to-today resets to the current month and selection.
- **AC-003**: New interface copy uses stable English keys (`calendar.title`, `calendar.backToToday`, `calendar.holidayPlaceholder`, `calendar.year`) present in all eight host catalogs with aligned key sets. Month option labels come from `Intl.DateTimeFormat` for the active language. Almanac content produced by `lunar-javascript` (term names, festivals, yi/ji, gan-zhi, weekday headers) remains the library's Chinese data.

## Design

Rewrite the draft as `apps/web/src/features/workspace/perpetual-calendar.tsx` with the styles in `perpetual-calendar.css`, keeping the original layout, colors and interaction logic. Reactive Vue state becomes React state plus memos: the grid derives from year, month and the selected day's `ymd`; the holiday list derives from the year. The shared `Dialog` from the documents feature hosts the component with a fixed-size dialog class. `home.tsx` adds an open-state boolean and makes the date row a keyboard-accessible trigger. `lunar-javascript` ships no types, so `apps/web/src/lunar-javascript.d.ts` declares the used surface; this also fixes the existing `home.tsx` import that failed `pnpm typecheck`.

## Tasks

- [x] T001 Port the calendar to `perpetual-calendar.tsx` and `perpetual-calendar.css` (AC-002).
- [x] T002 Open the dialog from the home date row with mouse and keyboard support (AC-001).
- [x] T003 Add the `calendar.*` keys to all eight catalogs and use `Intl` month labels (AC-003).
- [x] T004 Declare the `lunar-javascript` module types and pass the repository checks (AC-001, AC-002, AC-003).
- [x] T005 Review polish: pad the grid away from the left border, size the dialog to the calendar so the blue panel sits at the right edge with its rounding kept, move the rest/work badge to the cell's top-right corner, equalize the header title/close-button insets and pad the side panel text (AC-002).

## Validation

**Result**: passed

- **AC-003**: `pnpm exec vitest run tests/i18n.test.ts` passed 26 tests, covering catalog key and placeholder alignment for all eight locales.
- **AC-001, AC-002**: `pnpm typecheck` and `pnpm exec vite build --config apps/web/vite.config.ts` passed. A Node smoke run of the ported data logic against `lunar-javascript` produced six week rows, 42 cells, one today marker, deduplicated year holidays and correct holiday/rest/festival/yi/ji values for a sample day. Visual browser confirmation was not performed in this change. The T005 layout review pass re-ran the web build after the CSS-only adjustments.