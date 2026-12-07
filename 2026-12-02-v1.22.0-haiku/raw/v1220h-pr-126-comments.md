# kaipu-bench-wachi-v3#126 [replay] feat(desktop): Export screen with its own rail entry (replaces Prepare) - bot inline comments

## apps/kaipu-record/src/renderer/src/pages/export/export-page.tsx:337 · github-actions[bot] · 2026-12-02T06:47:03Z

| 👮 **Wachiman** | Destination cards say "about" for copies whose size is only a ceiling |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

DestinationRow's `sizes.sizeText` is wired to `estimateText` (export-page.tsx:337). `estimateText` (export-page.tsx:241-244) never produces the "up to" wording; only the stage's `sizeText` does (export-page.tsx:245-248, passed to the stage at :321). YouTube, Vertical and Square are `sizeKind "up-to"` (export-size.ts:36), so for the same copy the card reads the about-estimate while the stage below reads "up to ~X MB". The DestinationRow contract (destination-row.tsx:13) says the card shows "up to ~570 MB" for these. Fix: pass `sizeText` (the function the stage uses) to DestinationRow at this line.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-page.tsx:251 · github-actions[bot] · 2026-12-02T06:47:03Z

| 👮 **Wachiman** | Fill and Fit copies of Vertical and Square share one "Ready" slot |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The reuse lookup is keyed by preset only: `findReusableExports` keeps one newest file per preset (export-reuse.ts:70-75), and the fingerprint it matches is `encodeFingerprint(WHOLE_RECORDING_FINGERPRINT, preset)`, which takes no framing (export-presets.ts:185-188). Vertical and Square offer Fill and Fit (export-presets.ts:274-282, defaults fill and fit). So once a Fit copy exists, selecting Fill here (line 251 for the primary action, line 338 for the card's Ready badge) shows "Open the copy you have" (export-stage.tsx:121-124) and Enter opens the Fit file. The user gets a file with the other framing and no message. I did not read export-runner.ts to confirm the sidecar does not record framing elsewhere; if it does not, this is the failure. The deleted Prepare page likely had the same lookup, so this may predate the change, but the new screen keeps it. Question for the author: should the reuse key include framing, for example by adding it to the fingerprint passed to `startExport`?

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/prepare/prepare-path.ts:24 · github-actions[bot] · 2026-12-02T06:47:03Z

| 👮 **Wachiman** | Two names for the same two path builders |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧹 cleanup |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

`exportPath` and `exportNewPath` are aliases of `preparePath` and `prepareNewPath` (prepare-path.ts:24-25). The Export page imports the aliases (export-page.tsx:30-34), while `use-prepare-import.ts` still imports `preparePath` (use-prepare-import.ts:8). Both names reach the same function. Pick one name and update the callers, or keep the alias only where the old name is still used.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/library/library-page.tsx:53 · github-actions[bot] · 2026-12-02T06:47:03Z

| 👮 **Wachiman** | Dropping a video on the Library now navigates the window away instead of doing nothing |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The window-wide drop handler (`useFileDrop`) was removed from the Library. Nothing else at head calls preventDefault on a window drop in this app: `useFileDrop` is mounted only by `features/prepare/use-prepare-import.ts` (and so by the Export page), and no `will-navigate` handler exists under `apps/kaipu-record`. `features/library/hooks/use-file-drop.ts:9-11` says that a file dropped where nothing handles it makes Electron navigate the window to that file. So on the Library, a dragged MP4 replaces the app with the file's own page, and any export still running in the renderer's worker goes with it. The PR body (test step 12) says dropping a file on the Library "does nothing"; the code does not do that, and the PR says the app was not run in Electron. Fix: keep a window-level drop guard mounted on the Library (for example, a `preventDefault` on dragover/drop, or a `will-navigate` block in the main process), or state the behaviour change and test it.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-stage.tsx:80 · github-actions[bot] · 2026-12-02T06:47:03Z

| 👮 **Wachiman** | The stage no longer says what changes for the frame rate or the sound |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The removed Prepare detail had a "What changes" card that showed the frame-rate cap (`changeSmoothness` / `smoothCapped`) and the sound change (`changeSound`) from `plan.smoothness` and `plan.sound`. The new `DestinationStage` reads neither field (export-stage.tsx:80-118 render only the size card, the bar, and the keep line). In the renderer, `smoothness` and `sound` are read only by `features/prepare/destinations.test.ts:83-145`. So a 48 fps recording exported for YouTube or Slack is now re-encoded at a lower frame rate, and its audio is re-encoded, with nothing on the screen saying so. The PR body does not mention this removal. Either show these two lines again on the stage, or say in the PR that the change is dropped on purpose.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-stage.tsx:240 · github-actions[bot] · 2026-12-02T06:47:03Z

| 👮 **Wachiman** | Fill / Fit explanations are now tooltips only |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The Fill and Fit hints were visible text under the framing control in the removed ShapeCard. Here they are only the `title` attribute on each radio button (export-stage.tsx:240), so keyboard users and touch users cannot see what Fill crops or what Fit pads. Put the hint back in visible text next to the group, as before.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/library/library-page.test.tsx:85 · github-actions[bot] · 2026-12-02T06:47:03Z

| 👮 **Wachiman** | Library no longer stops a file drop from navigating the window, and this test passes without checking it |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The Library's window drop handler was removed (library-page.tsx has no drop listener; `useFileDrop` is now mounted only by Export through `use-prepare-import.ts:55`). The repo's own comment in `use-file-drop.ts:10-11` says a file dropped where nothing handles it makes Electron navigate the window to that file. No `will-navigate` guard exists in `apps/kaipu-record/src/main` (the nearest handler is `index.ts:400`, `setWindowOpenHandler`). So dropping a video on the Library now replaces the app view with the file. The PR body (How to test, step 12) says dropping a file there "does nothing", which the code does not do.

The test at lines 80-87 only asserts that `importVideoFiles` was not called, which is true with no handler at all, so it cannot catch this. It should assert that the drop default was prevented, the way `use-file-drop.test.tsx:44` and `export-page.test.tsx` (`dropFiles`) do. The Library then needs to keep the window from taking the drop (preventDefault on dragover and drop) without importing, as it did before this PR.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-page.test.tsx:251 · github-actions[bot] · 2026-12-02T06:47:03Z

| 👮 **Wachiman** | Test name promises a card check the test does not make |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The name says "the cards say where it went", but the test only checks the "% lighter" text, the Export button label and the start arguments. Nothing checks the Email card's label or the Ready state on the Slack · Discord card, which is what the name describes. Either add that assertion or shorten the name.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-page.test.tsx:265 · github-actions[bot] · 2026-12-02T06:47:03Z

| 👮 **Wachiman** | "Stop at its ends" only tests the left end |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The test moves left from the first card and checks that it stays on YouTube, but never moves right to the last card (Keep full quality). The right-hand clamp at `export-page.tsx:267-270` is untested. Add an ArrowRight sequence that reaches the last card and stays there, or rename the test to cover only the left end.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/shell/sidebar.test.tsx:39 · github-actions[bot] · 2026-12-02T06:47:03Z

| 👮 **Wachiman** | "with and without a video" asserts only the video case |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The test is named "is active on Export with and without a video", but it only renders `/export/asset-1` (line 40) and checks `aria-current`. The no-video route (`ROUTES.exportNew`, `/export`) is never rendered in this test. Either add the `/export` case or rename the test to match what it checks.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-page.module.css:15 · github-actions[bot] · 2026-12-02T06:47:03Z

| 👮 **Wachiman** | \`.screen\` overflow:hidden still clips the no-video Library picker |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The PR removed the scroll box from `.wrap` (export-drop-zone.module.css:10) so that the Library picker "must not be clipped", but `.screen` still has `overflow: hidden` here. The picker is `position: absolute; top: calc(100% + 6px)` with `max-height: min(320px, 45vh)` (video-picker.module.css:6-12), and it opens below the drop zone's "Pick from Library" button (export-drop-zone.tsx:40-50). By my estimate at the default 900×670 window, the button sits about 400px below the screen top and the panel can reach about 710px, past the `.screen` bottom at about 662px (`height: calc(100% + 2 * var(--space-xl))`). With roughly 8 or more originals in the Library, the last rows would be cut off and unreachable by mouse. I did not render this, so the geometry is an estimate. Check it at 900×670 with a long list. The comment in export-drop-zone.module.css:10 says the opposite of what this rule does.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/destination-row.module.css:51 · github-actions[bot] · 2026-12-02T06:47:03Z

| 👮 **Wachiman** | Focus ring on the destination cards is 1px wider than the scroll box's padding |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

`.row` sets `overflow-x: auto; overflow-y: hidden` with `padding: 3px` (lines 48-51). `.card:focus-visible` draws a 2px outline at `outline-offset: 2px` (lines 84-87), so the outline reaches 4px outside each card. The scroll box clips at its padding edge, 3px out, so the outermost pixel of the keyboard focus ring is clipped on the top, bottom and outer sides. The padding is sized for the 3px `box-shadow` ring of the selected card (lines 78-82), not for the focus outline. Raise the padding to 4px, or the focus outline offset to 1px.

<!-- wachi:finding -->

## apps/documentation/src/content/docs/backlog/export-screen.md:57 · github-actions[bot] · 2026-12-02T06:47:03Z

| 👮 **Wachiman** | Finished Email copies are named 'Slack · Discord' in Recent exports |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The doc accepts that a Balanced file reads as the chat copy, but it only says the Ready badges follow that rule. The same mapping reaches the Recent exports row. recent-exports.tsx:65 runs destinationOfPreset(copy.export!.preset); for balanced that returns 'chat' (destinations.ts:102-107, and DESTINATION_IDS puts chat before email). recent-exports.tsx:71 then renders t(EXPORT_NAME[destination]), which is cardChat = 'Slack · Discord' (export-copy.ts:16, en.json:903). So an Email export is labelled 'Slack · Discord' once it finishes, while the running row names it from running.destination (recent-exports.tsx:50) and says Email. Fix in recent-exports.tsx: label a finished copy from the destination it was made for, if the copy record carries one. If it cannot, this doc should say that finished Email copies read as 'Slack · Discord'.

<!-- wachi:finding -->

## packages/i18n/messages/en.json:938 · github-actions[bot] · 2026-12-02T06:47:03Z

| 👮 **Wachiman** | Drop zone copy names only MP4 and MOV |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

dropBody says 'Any MP4 or MOV'. The import accepts .mp4, .mov, .m4v and .webm (shared/import-video.ts:12), and the rejection message names the same four (use-import-videos.test.tsx:163). Name the full list or say 'video files'. The es.json line has the same gap.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/library/library-page.module.css:108 · github-actions[bot] · 2026-12-02T06:47:03Z

| 👮 **Wachiman** | Comment for the removed import strip is left behind |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧹 cleanup |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

Line 108 is the NIW2-579 'Drop a video here' strip comment. This PR deletes the .importZone rule under it (the diff's hunk at 106-110) and the strip itself, so the comment now sits above the .stickyBar comment and describes nothing on this page. Delete line 108.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-stage.module.css:1 · github-actions[bot] · 2026-12-02T06:47:04Z

| 👮 **Wachiman** | Header comment describes the parent's height rule, not this class |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

Lines 1-5 say the stage 'takes what height is left' between the header and the row. This file's .stage (lines 6-12) sets only width, max-width, flex column and gap. The height and scrolling are in export-page.module.css .stage (flex: 1, min-height: 0, overflow-y: auto, lines 18-24), which export-page.tsx:306 applies. Move the height sentence to that file, or say here that the parent sizes it.

<!-- wachi:finding -->

## apps/documentation/src/content/docs/backlog/index.mdx:34 · github-actions[bot] · 2026-12-02T06:47:04Z

| 👮 **Wachiman** | Backlog rows still describe a Prepare screen that this PR renames |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

Row 33 ('Prepare — where is your video going?') and row 34 ('drop anywhere on Prepare') name the screen Prepare, while row 35 says Export replaces Prepare and the Library stops importing. Row 34's drop-zone description is now Export's behaviour. Update rows 33-34 to point at Export, or note there that the Prepare rows describe the same work under its old name.

<!-- wachi:finding -->
