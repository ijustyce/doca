# 记住文档内容宽度选择

**Level**: standard

**Status**: implemented

**Created**: 2026-12-19

**Decision**: Record the rich-text content width as an account page-state preference (`ui.docPageWidth`) with a localStorage mirror, while keeping the existing per-document `page_width` record and fallback behavior.

## Scope

The Web rich-text document editor width menu (`doc.width`), the account settings page (a page-width select below list density), the shared page-state key whitelist, and the assistant `page_state` tool description. No database schema change: `user_page_state` is the existing generic per-user key/value store. The mobile client is out of scope.

## Acceptance

- **AC-001**: Changing the width still saves the document record through `PATCH /resources/:id/page-width`, and a successful change also records the choice as page state `ui.docPageWidth` and the local mirror `doca.doc-page-width`. A failed change reverts the editor and records nothing.
- **AC-002**: Opening a rich-text document applies the remembered selection when one exists: the account page state outranks the local mirror and the document's own value; the mirror paints the first frame while the account value is in flight. Without any saved preference, behavior matches the previous document-value-then-A4 fallback. An explicit choice made while a stale preference load is in flight is never overwritten by that load.
- **AC-003**: The existing `/me/page-state` endpoint accepts `ui.docPageWidth` only with `a4`, `a3` or `fluid`; the assistant `page_state` tool lists the key, and an assistant-driven update applies to an open editor through the existing `doca-page-state` event.
- **AC-004**: Type check, the page-state and document-page-width tests, and `pnpm sdd:check` pass on this change.
- **AC-005**: The account settings page shows a page-width select (A4 / A3 / fluid) below list density. It reads the same account page state with the localStorage mirror fallback, writes through the same shared remember path, and open editors and other settings views follow the change live through the `doca-page-state` event. Changing it does not touch the server preferences object or any open document's record.

## Design

The repository already has a system setting store for per-user k-v UI preferences: `user_page_state` behind `/me/page-state`, whitelisted in `packages/core/src/modules/page-state.ts` and readable/updatable by the assistant. The change follows the established `ui.filesView` pattern: account page state is authoritative across devices, a localStorage mirror serves the first frame and offline reads, and both are written after a successful change.

Precedence when opening a document: account page state → local mirror → the document's own `page_width` → A4. The per-document `page_width` column keeps its existing meaning and is still written on every explicit change, so the document record and stats view stay current; saved data is never reinterpreted and no reader fallback is introduced. Users without a saved preference observe exactly the previous behavior.

The editor ignores a preference load that resolves after an explicit in-editor choice, so a stale read cannot undo a new selection. Assistant updates arrive through the existing `doca-page-state` window event and apply to the open editor without touching the document record.

The read/remember/event logic lives in one shared module (`apps/web/src/features/documents/document-page-width-preference.ts`) used by both the editor menu and the account settings select, so both surfaces store and read identically. `rememberPageWidthChoice` writes the mirror, the account page state, and dispatches `doca-page-state`, which keeps open editors and the settings select in sync across surfaces. The settings select is deliberately outside the server preferences save flow: width is a UI preference, not a profile field, and changing it must not rewrite a document's `page_width` record.

## Tasks

- [x] T001 Add `ui.docPageWidth` to the page-state key whitelist with `a4`/`a3`/`fluid` validation. AC-003.
- [x] T002 Read the mirror and account preference in `useDocumentPageWidth`, write both after a successful change, honor `doca-page-state` events, and guard against stale loads after an explicit choice. AC-001, AC-002.
- [x] T003 List the key in the assistant `page_state` tool description and examples. AC-003.
- [x] T004 Extend the page-state unit test, add jsdom coverage for the width preference behavior, and run type check and `pnpm sdd:check`. AC-004.
- [x] T005 Extract the shared read/remember/event module, add the settings page-width select below list density with `settings.pageWidth` copy in all catalogs. AC-005.

## Validation

**Result**: passed

`pnpm typecheck`, `npx vitest run tests/document-page-width.test.ts tests/page-state.test.ts tests/i18n.test.ts tests/i18n-coverage.test.ts` (69 tests) and `pnpm sdd:check` passed on 2026-12-20. The new jsdom coverage verifies AC-001, AC-002 and AC-003 event behavior; whitelist validation covers AC-003 server-side rules; the i18n tests cover the new `settings.pageWidth` key alignment across all eight catalogs. Browser session verification was not run; claims are scoped to this run.

## References

[Page-state keys](../../packages/core/src/modules/page-state.ts) · [Files view precedent](../058-web-reading-browser-compatibility/spec.md) · [Doca workflow](../../docs/sdd.md)