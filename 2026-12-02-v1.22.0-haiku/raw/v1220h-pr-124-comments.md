# kaipu-bench-wachi-v3#124 [replay] feat(desktop): recording detail — title on top, destinations strip, copies from this original - bot inline comments

## apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx:142 · github-actions[bot] · 2026-12-02T06:43:37Z

| 👮 **Wachiman** | The file is now probed on every open of a local recording |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | ⚡ perf |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The probe used to be read only when the heavy banner or the post-recording card needed it (the removed comment above the old call). Now `useSourceProbe(preparable?.id ?? null)` runs on every visit to a local recording's page. `probeSource` reads container metadata and a few packets (use-prepare-copy.ts:38-40). The page needs the numbers for the dimensions line, the destination cards and the copy rows, so the cost is intended. It is still a file read on each navigation, including the common case of a plain recording with no copies. If that cost matters, gate the read on `showDestinations || hasCopies || heavy || showCard`.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/prepare/components/destinations-panel.tsx:91 · github-actions[bot] · 2026-12-02T06:43:37Z

| 👮 **Wachiman** | Cards show a bare ellipsis forever when the file probe fails |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

`size ?? "…"` is the only state for a card without an estimate. `useSourceProbe` returns status error with probe null when the read fails or the file is unusable (use-prepare-copy.ts:55-57), and the page then passes probe=null (library-detail-page.tsx:492). Every card except the archive card then shows "…" for the rest of the visit, with no message that the size could not be read. The cards still work, since a click opens Prepare, where the error surfaces. Consider showing a distinct text for the error state, or the "Full size"/file-size fallback, instead of the same placeholder used while loading.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/prepare/components/destinations-panel.tsx:81 · github-actions[bot] · 2026-12-02T06:43:37Z

| 👮 **Wachiman** | aria-label on each card hides its size and line from screen readers |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

`aria-label` replaces the button's content as its accessible name. The card's line, the size estimate ("~22 MB", "up to ~…") and the send-more/keep-light tone are therefore not announced. Screen reader users get only "Export a copy for YouTube", which is the one thing the card does not say. Either drop the aria-label (the name and line already read as text) or fold the size into the label with `t(...)`.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/prepare/components/master-copies-panel.test.tsx:140 · github-actions[bot] · 2026-12-02T06:43:37Z

| 👮 **Wachiman** | Test named for hiding the button asserts only the click |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The test "Open in Export → shows only where there is an export screen to open" renders with `onOpenExport` and checks that a click calls it. Nothing asserts that the button is absent when `onOpenExport` is omitted, which is the case the name describes and the one the panel's `onOpenExport?` prop exists for (master-copies-panel.tsx:122-126). Add a render without the prop and assert `queryByRole("button", { name: "Open in Export →" })` is null, or rename the test to match what it checks.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/prepare/components/master-copies-panel.test.tsx:100 · github-actions[bot] · 2026-12-02T06:43:37Z

| 👮 **Wachiman** | Test overwrites window.electronAPI.startFileDrag and never restores it |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

`window.electronAPI.startFileDrag = startFileDrag` replaces the shared setup mock for the rest of this file and nothing puts it back. The sibling test in export-status-cards.test.tsx:143-152 uses `vi.spyOn` and `mockRestore()` for the same method. Use the same pattern here so a later test in this file that drags does not inherit a stale spy.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx:190 · github-actions[bot] · 2026-12-02T06:43:37Z

| 👮 **Wachiman** | The destinations panel may flash back after a background copy finishes |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | ❓ question |
| **Confidence** | 🟥⬜⬜ Low |
| **Track record** | no record yet · seed |

`showDestinations` is true whenever `hasCopies` is false (lines 189-191). When a copy finishes, `running` goes null and the copy only appears in `exports` after the `refresh()` started in the effect at lines 146-148 resolves. Between those two points `hasCopies` is false, so the "Where is it going?" panel and its "Export a copy" hiding can reappear for the length of the re-list. Whether that window is visible depends on the runner and on the library refresh timing, which I did not read. If it is visible, consider keying the panel on the runner's ready state as well.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.test.tsx:284 · github-actions[bot] · 2026-12-02T06:43:37Z

| 👮 **Wachiman** | No test covers a file that cannot be read, where the size placeholder never resolves |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

Since this change the page reads the file of every local recording (library-detail-page.tsx:142), not only heavy ones. When the read fails, useSourceProbe sets status 'error' with probe null (use-prepare-copy.ts:55-57). The page passes only that null probe down, and destinations-panel.tsx:43 and :91 then render the '…' placeholder on every card, the same as while loading. This test waits for the placeholder to disappear only in the success case. Nothing in this file renders a probe that returns null, so that state is unpinned.

<!-- wachi:finding -->
