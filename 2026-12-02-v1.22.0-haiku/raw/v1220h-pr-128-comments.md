# kaipu-bench-wachi-v3#128 [replay r2] feat(desktop): ready copy shows up in the Library; minimizable export widget - bot inline comments

## apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.tsx:80 · github-actions[bot] · 2026-12-02T06:45:08Z

| 👮 **Wachiman** | Library ready card's Show in Finder and drag leave the copy unseen |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The Library card's Show in Finder (line 80) and drag start (lines 90-94) call only the IPC; they never call markCopySeen. The sibling ExportReadyCard does call it on both actions (apps/kaipu-record/src/renderer/src/features/status-cards/export-status-cards.tsx:279-281 and 292-294). The header of ready-copies.ts (lines 9-11) says a copy is unseen until the user opens it or 'acts on its ready card (Show in Finder, drag it out)', which the Library card does not do. The PR body says the card stays until it is opened, closed, or the user leaves the Library, which matches this code. So either the header or the code is wrong. Consequence: after Show in Finder the card stays on the grid, and the '1 copy ready' chip and outline stay too. The test at library-page.test.tsx:196-213 checks the reveal and drag calls but not the seen state, which export-status-cards.test.tsx:154-180 does check for the status card. Which behaviour is intended?

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.tsx:93 · github-actions[bot] · 2026-12-02T06:45:08Z

| 👮 **Wachiman** | Library card drags the raw title, so an empty title drags the vault id file |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The card names the file with the fallback title (lines 37-38: `video.title || tLibrary("untitled")`, and the button says 'Drag Untitled.mp4'), but the drag passes the raw `video.title` (line 93). The main handler only attaches a friendly name when the name is non-empty (apps/kaipu-record/src/main/library/index.ts:169-172), so an untitled copy is dragged under its vault id, while the label promises the other name. The same empty-title case is already handled for display in video-card.tsx:114. Passing the same `title` value used for the label would make them agree. ExportReadyCard passes `recording.title`, which is never empty.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/status-cards/export-status-cards.tsx:216 · github-actions[bot] · 2026-12-02T06:45:08Z

| 👮 **Wachiman** | Minimized pill nests a progressbar inside a button, which hides the progress from assistive tech |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

ExportProgressPill is a button with aria-label 'Show the export's progress' (lines 199-204), and inside it a span with role=progressbar and aria-valuenow (lines 216-224). A button's children are presentational, and its aria-label replaces its text, so screen readers get neither the percent nor a progressbar. Focus also drops to the body when the Minimize button or the pill unmounts on toggle, since the replacement element is a new node. A progressbar on the button itself, or the percent in the label, would keep the progress available.

<!-- wachi:finding -->
