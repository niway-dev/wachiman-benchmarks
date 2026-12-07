# kaipu-bench-wachi-v3#129 [replay r2] feat(desktop): recording detail — title on top, destinations strip, copies from this original - bot inline comments

## apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx:142 · github-actions[bot] · 2026-12-02T06:44:13Z

| 👮 **Wachiman** | The file is probed on every visit to any local recording page |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | ⚡ perf |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

`useSourceProbe(preparable?.id ?? null)` now runs for every local recording, copies included. Before this change it ran only when the heavy banner or the post-recording card needed the numbers (the removed `heavy || showCard` gate). `probeSource` opens the file and reads track metadata and first packets (apps/kaipu-record/src/renderer/src/features/video-editor/export/probe-source.ts:28-32), and nothing caches the result: each mount re-reads it (apps/kaipu-record/src/renderer/src/features/prepare/use-prepare-copy.ts:47-50). The dimension line, the destination sizes and the copy facts all need it, so the read is intended, but it now happens on every visit. Decide whether that cost is acceptable or cache the probe per assetId.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/prepare/components/destinations-panel.tsx:91 · github-actions[bot] · 2026-12-02T06:44:13Z

| 👮 **Wachiman** | Destination sizes stay at the placeholder when the file cannot be read |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

When the probe fails, `useSourceProbe` returns a null probe (apps/kaipu-record/src/renderer/src/features/prepare/use-prepare-copy.ts:57), and `estimate` returns null for every destination except the archive card (line 43). Each card then keeps the `…` placeholder for the rest of the page's life: there is no retry and no line saying the file could not be read. The page passes that null probe straight through (apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx:492). Consider a visible state for the failed read.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/prepare/components/master-copies-panel.test.tsx:140 · github-actions[bot] · 2026-12-02T06:44:13Z

| 👮 **Wachiman** | The 'shows only where there is an export screen' test never checks the absent case |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The test name says the 'Open in Export →' button shows only where there is an export screen to open, but the test only clicks the button when `onOpenExport` is passed. Nothing asserts that the button is absent when the prop is omitted, which is the case the name describes. Render without `onOpenExport` and assert `queryByRole('button', { name: 'Open in Export →' })` is null, or rename the test to what it checks.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/prepare/components/master-copies-panel.test.tsx:100 · github-actions[bot] · 2026-12-02T06:44:13Z

| 👮 **Wachiman** | The Drag test replaces the global preload stub and never restores it |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The test assigns `window.electronAPI.startFileDrag = startFileDrag` and leaves it replaced. The sibling test in apps/kaipu-record/src/renderer/src/features/status-cards/export-status-cards.test.tsx:143-152 uses `vi.spyOn` and `mockRestore`. Use the same pattern here so the stub does not leak into later tests in this file.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/prepare/components/master-copies-panel.tsx:174 · github-actions[bot] · 2026-12-02T06:44:13Z

| 👮 **Wachiman** | Does Drag do nothing for a copy that has no poster in the vault? |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | ❓ question |
| **Confidence** | 🟥⬜⬜ Low |
| **Track record** | no record yet · seed |

Drag works only if main finds a thumbnail for the copy: `if (icon.isEmpty()) return;` (apps/kaipu-record/src/main/library/index.ts:166-168), and the IPC send is fire-and-forget, with errors only logged (apps/kaipu-record/src/main/library/index.ts:174). Do copies made by Prepare always have a poster? If some do not, the Drag button does nothing and the page says nothing about why. I did not read the code that writes a copy's thumbnail.

<!-- wachi:finding -->

## apps/documentation/src/content/docs/backlog/prepare-screen.md:183 · github-actions[bot] · 2026-12-02T06:44:13Z

| 👮 **Wachiman** | Validation step says to drag the row; only the Drag button starts a file drag |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

Line 183-184 says "Drag the copy's row out of the page into Finder". Only the Drag button carries draggable and onDragStart (master-copies-panel.tsx:166-176). The row contains a plain link, so dragging the row starts a browser link drag, not a file drag. Say "drag the copy's Drag handle" so the manual check tests the right control.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.test.tsx:525 · github-actions[bot] · 2026-12-02T06:44:13Z

| 👮 **Wachiman** | Picture-size assertion does not check that the size follows from the preset |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The comment at line 524 says the copy's picture size "follows from the master's (2560 × 1440) and its preset", but the regex /× \d+ · 9.0 MB$/ accepts any width and height. A regression that shows the master's own 2560 × 1440, or any other digits, still passes. Assert the exact string the light preset resolves to for this probe, as the destination-card test does for sizes.

<!-- wachi:finding -->
