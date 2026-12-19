# kaipu-bench-wachi-v3#131 [replay r2] feat(desktop): Export screen with its own rail entry (replaces Prepare) - bot inline comments

## apps/kaipu-record/src/renderer/src/pages/export/export-page.tsx:251 · github-actions[bot] · 2026-12-02T06:49:53Z

| 👮 **Wachiman** | "Ready" matches by preset only, so a Fill copy can open a Fit copy |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

`existing` looks up `reusable[plan.target.presetId]` (line 251), and the card's Ready badge does the same (line 338). Vertical and Square share one preset each, but the framings state (lines 218-221) lets the user pick Fit or Fill for the same preset. Nothing in the reuse key records the framing: the encode fingerprint is content plus preset revision only (`encodeFingerprint`, apps/kaipu-record/src/renderer/src/features/video-editor/export/export-presets.ts:185-188; written at export-runner.ts:452-453), and the sidecar keeps only `exportPreset` and `exportFingerprint` (apps/kaipu-record/src/main/library/library-vault.ts:44-46, apps/kaipu-record/src/shared/types/ipc.ts:728-735). So a Fit copy satisfies a Fill request: the card shows Ready and Enter (`primary`, lines 262-265) opens the Fit file silently. Fix: make the reuse check compare framing too (this needs the framing to be recorded in the sidecar or the fingerprint, which changes stored data), or stop showing Ready for framed presets.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-page.tsx:337 · github-actions[bot] · 2026-12-02T06:49:53Z

| 👮 **Wachiman** | Cards drop the "up to" qualifier that the row documents |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The page passes `sizeText: estimateText` to the row (line 337). `estimateText` (lines 241-244) never returns the "up to" wording, so YouTube, Vertical and Square cards read "~570 MB" while the stage for the same plan reads "up to ~570 MB" (`sizeText`, lines 245-248, used at line 321). These three presets are `up-to` kind (apps/kaipu-record/src/renderer/src/features/video-editor/export/export-size.ts:34-37), so the card claims an expected size where the copy is a ceiling. `DestinationSizes` documents the card output as "up to ~570 MB" (apps/kaipu-record/src/renderer/src/pages/export/destination-row.tsx:13). Fix: pass `sizeText` instead of `estimateText`. Confidence is medium because the intent rests on the interface comment.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-page.tsx:375 · github-actions[bot] · 2026-12-02T06:49:53Z

| 👮 **Wachiman** | Enter starts an export while the Library picker is open |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

`isPrimaryEnter` returns true for any target that is not a field, link or non-radio button. It does not exclude an open `role="dialog"`, unlike `destinationStep` (line 364). The VideoPicker panel is a dialog (apps/kaipu-record/src/renderer/src/pages/export/video-picker.tsx:68-75), and a click on its empty area moves focus to the body. Enter then calls `primary` (line 282) and starts a background copy with the picker still open. Consider adding the same dialog check.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/destination-row.tsx:23 · github-actions[bot] · 2026-12-02T06:49:53Z

| 👮 **Wachiman** | "Omitted with no video" describes a case no caller produces |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The `sizes` prop is documented as omitted when there is no video, and the `sizes &&` branch in `CardSize` call site (line 80) exists for that. The only caller, export-page.tsx:332-340, always passes `sizes`, and the row is not rendered without a video (export-page.tsx:101-115). Either drop the optional prop and branch, or correct the comment.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/prepare/prepare-path.ts:25 · github-actions[bot] · 2026-12-02T06:49:53Z

| 👮 **Wachiman** | Two names for the same two path builders |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧹 cleanup |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

`exportPath` and `exportNewPath` are re-exports of `preparePath` and `prepareNewPath` under new names. The new page imports the Export names (export-page.tsx:30-34) while the other entry points keep the Prepare names. Pick one name, or leave a single alias with a reason, so a reader does not have to learn both.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-page.tsx:112 · github-actions[bot] · 2026-12-02T06:49:53Z

| 👮 **Wachiman** | Library path is hard-coded beside ROUTES.libraryDetail |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧹 cleanup |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

`onOpen` (line 112) and `onOpenExisting` (line 162) build `/library/${...}` by hand. `ROUTES.libraryDetail` exists (apps/kaipu-record/src/shared/routes.ts:16), and the header of that file says literal route strings drift silently. Use `ROUTES.libraryDetail.replace(":assetId", encodeURIComponent(...))`, as the Export paths do.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-copy.ts:29 · github-actions[bot] · 2026-12-02T06:49:53Z

| 👮 **Wachiman** | EXPORT_ORDER is not checked against the destination list |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🧹 cleanup |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

`EXPORT_ORDER` is typed `readonly DestinationId[]`, so the compiler does not require every destination. A destination added to `DESTINATION_IDS` (apps/kaipu-record/src/renderer/src/features/prepare/destinations.ts:37-45) would be missing from the bottom row with no error, since the row maps this array (destination-row.tsx:60). Type it as an exhaustive record or a tuple checked against `DESTINATION_IDS`.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-page.tsx:144 · github-actions[bot] · 2026-12-02T06:49:53Z

| 👮 **Wachiman** | Nothing bounds the "Reading your recording…" wait |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥⬜⬜ Low |
| **Track record** | no record yet · seed |

While the probe is pending, the screen shows "Reading your recording…" (line 145) with no timeout. `useSourceProbe` (apps/kaipu-record/src/renderer/src/features/prepare/use-prepare-copy.ts:42-63) and `probeSource` (apps/kaipu-record/src/renderer/src/features/video-editor/export/probe-source.ts:28-47) have no bound, so a probe that never settles leaves the screen stuck until the user leaves. This is inherited from Prepare, not introduced here. Confidence is low: I did not check whether the underlying media read can hang.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-stage.tsx:240 · github-actions[bot] · 2026-12-02T06:49:53Z

| 👮 **Wachiman** | Fit / Fill explanation is now only a hover tooltip |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The deleted destination-detail.tsx ShapeCard showed the choice's explanation as visible text under the Fit / Fill buttons (`framingFitHint` / `framingFillHint` in an optionHint paragraph). In export-stage.tsx the same strings are only the `title` attribute on each radio (line 240). The card (lines 228-250) has no visible hint paragraph. The Fill text says the edges of the recording are cut off, so a user can pick a cropping choice without seeing that it crops. Keyboard and touch users cannot read a tooltip at all. Fix: render the hint as visible text under the segmented control, as the deleted ShapeCard did.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/library/library-page.tsx:53 · github-actions[bot] · 2026-12-02T06:49:53Z

| 👮 **Wachiman** | Dropping a file on the Library now falls through to the browser default |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The removed useFileDrop call (deleted in this diff, lines 52-53 of the base) was one of the window drop/dragover handlers. The only remaining one is use-file-drop.ts:49-51, which the Export screen mounts through usePrepareImport (use-prepare-import.ts:55). On the Library nothing calls preventDefault for dragover or drop, so Chromium's default for a dropped file applies: the window navigates to the file. The renderer loads over file:// (router.tsx:40), so the app is replaced until it restarts. The backlog spec says the Library 'no longer takes window drops', so removing the import is intended. The navigation default is not addressed anywhere. I found no will-navigate or drop guard in apps/kaipu-record/src. Confidence is medium because the Electron default is platform behaviour, not repo code. Fix: keep a window-level dragover/drop preventDefault for pages other than Export, in the app shell or the window setup.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/shell/sidebar.tsx:122 · github-actions[bot] · 2026-12-02T06:49:53Z

| 👮 **Wachiman** | Export badge calls a function still named for the Library badge |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧹 cleanup |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

`useExportBadge` now returns `libraryBadgeCount(...)` for the Export rail item. The function (`apps/kaipu-record/src/renderer/src/features/video-editor/export/ready-copies.ts:70`) and its doc comment at `ready-copies.ts:4-6` still say the Library rail item carries the count. Either rename it (it has no other callers in the repo besides sidebar.tsx and the ready-copies tests) or update those comments so the next reader does not look for a Library badge.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/library/library-page.test.tsx:80 · github-actions[bot] · 2026-12-02T06:49:53Z

| 👮 **Wachiman** | Is a video dropped on the Library now left to Electron's default (navigating the window)? |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | ❓ question |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The test asserts only that no import runs. It does not check that the drop is prevented or what the page does with it. Nothing in the Library still listens for file drags: library-page.tsx has no drop hook (it no longer imports useFileDrop), and a grep of apps/kaipu-record for dragover, drop and will-navigate finds only use-file-drop.ts. use-file-drop.ts:10-11 says a file dropped where nothing handles it makes Electron navigate the window to that file, and use-file-drop.ts:31-32 says the drop is refused without preventDefault on dragover. The PR body says dropping a file on the Library 'does nothing'. Has that been checked in Electron? If the window does navigate, the app's page is replaced; the test would still pass.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-page.test.tsx:424 · github-actions[bot] · 2026-12-02T06:49:53Z

| 👮 **Wachiman** | Test named for Pick from Library and Browse files does not assert either button |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The title is 'a drop zone, Pick from Library, Browse files and the recent exports', but the body (lines 425-435) checks the heading 'Export', the 'Drop a video here' heading, the body text, the 'Recent exports' region and one recent row. Nothing checks the 'Pick from Library' or 'Browse files…' buttons, which ExportDropZone renders (export-drop-zone.tsx:40-54). Add the two button assertions or rename the test.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-page.test.tsx:309 · github-actions[bot] · 2026-12-02T06:49:53Z

| 👮 **Wachiman** | Change video test cannot show the screen starting over for another recording |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The 'Other take' fixture is built with recording({ assetId: 'asset-3', ... }), which keeps the default local id 'rec-1' (export-page.test.tsx:50, 61-70). ExportScreen is keyed by preparable.id (export-page.tsx:151-152), so in this test the key does not change and the screen does not remount. The test checks only the URL, so it cannot tell whether a new recording starts with the selection reset. Give the fixture its own local id, as the imported() helper does (line 397).

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-page.module.css:4 · github-actions[bot] · 2026-12-02T06:49:53Z

| 👮 **Wachiman** | Sizing comment says the app opens at 900 × 670; the renderer applies the 1040 × 760 main preset on every sidebar page |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The comment says the layout is sized for 'the window the app opens at (900 × 670, `createWindow` in main)'. createWindow does create a 900 × 670 BrowserWindow (apps/kaipu-record/src/main/index.ts:265-266). But AppShell calls useWindowPreset(presetForPath(pathname)) on every route (apps/kaipu-record/src/renderer/src/shell/app-shell.tsx:44). presetForPath maps /export to 'main' (apps/kaipu-record/src/shared/window-size.ts:82-88), and the 'main' preset is 1040 × 760 (window-size.ts:50). Main applies it through fitPresetToDisplay (apps/kaipu-record/src/main/index.ts:949-957). So the page is at 1040 × 760 after its first frame. The layout probably still works at that size, so this is a comment fix, not a defect.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/shell/sidebar.test.tsx:39 · github-actions[bot] · 2026-12-02T06:49:53Z

| 👮 **Wachiman** | 'with and without a video' test only renders the video case |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The test is named 'is active on Export with and without a video', but its only render is renderAt('/export/asset-1') (line 40). The no-video route ROUTES.exportNew ('/export', apps/kaipu-record/src/shared/routes.ts:20) is registered in renderAt but never asserted as active. Either add a renderAt(ROUTES.exportNew) assertion or drop 'and without a video' from the name.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/destination-row.module.css:85 · github-actions[bot] · 2026-12-02T06:49:53Z

| 👮 **Wachiman** | Keyboard focus ring on a destination card is clipped by 1px at the row edge |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The focus outline is 2px wide with a 2px offset, so it is drawn 4px outside the card. .row has overflow-x: auto and overflow-y: hidden with padding: 3px (lines 43-53), so it clips at its padding edge, which sits only 3px outside the cards. The outermost 1px of the focus ring is cut off on the top, bottom and outer left and right cards. The 3px padding comment at line 50 covers only the selection ring (3px box-shadow), not the 4px focus outline. Widening the row padding to 4px, or moving the focus style to an inset outline, fixes it. Cosmetic only; the focus indicator stays visible.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-drop-zone.module.css:10 · github-actions[bot] · 2026-12-02T06:49:53Z

| 👮 **Wachiman** | Is the Library picker clipped by the no-video screen's overflow: hidden? |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | ❓ question |
| **Confidence** | 🟥⬜⬜ Low |
| **Track record** | no record yet · seed |

The comment says the wrap is 'not a scroll box: the Library picker opens below its button and must not be clipped'. The wrap is not the only ancestor, though: the no-video .screen is overflow: hidden (apps/kaipu-record/src/renderer/src/pages/export/export-page.module.css:15), and the picker is absolutely positioned below its button with max-height min(320px, 45vh) (apps/kaipu-record/src/renderer/src/pages/export/video-picker.module.css:6-12). Would a picker opened low in a short window get cut off at the screen's bottom edge? I could not measure the layout, so I cannot confirm it; the author would know the window sizes they checked.

<!-- wachi:finding -->

## apps/documentation/src/content/docs/backlog/export-screen.md:50 · github-actions[bot] · 2026-12-02T06:49:53Z

| 👮 **Wachiman** | A file dropped on the Library makes the window navigate to that file |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The doc says the Library 'no longer takes window drops', but nothing else in the app now handles a drop. useFileDrop is the only window-level drop or dragover listener (apps/kaipu-record/src/renderer/src/features/library/hooks/use-file-drop.ts:49-51), and the Library no longer mounts it (library-page.tsx:362 is the card action and the file has no useFileDrop reference). A search of apps/kaipu-record for ondrop, ondragover, onDrop=, onDragOver= and will-navigate, excluding tests, found nothing outside that hook. The main process only sets setWindowOpenHandler (apps/kaipu-record/src/main/index.ts:400), which does not stop navigation. The hook's own comment (use-file-drop.ts:9-11) says a file dropped where nothing handles it makes Electron navigate the window to that file. So a video dropped on the Library, or on Record, Editor, Settings or Cloud, replaces the renderer and discards in-memory renderer state with no warning. Fix: keep a window-level dragover and drop handler that calls preventDefault, mounted for the whole shell, so a stray drop is refused. Then decide what the Library does with a drop; that is a product call (see judgement).

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-stage.module.css:1 · github-actions[bot] · 2026-12-02T06:49:53Z

| 👮 **Wachiman** | The stage comment describes the page wrapper's scroll, not this class |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The header comment says the stage 'takes what height is left' and 'scrolls on its own'. That behaviour belongs to .stage in export-page.module.css (flex: 1, min-height: 0, overflow-y: auto, lines 18-24), which export-page.tsx:306 applies. This file's .stage (line 6) is the DestinationStage wrapper: width, max-width and a column flex. It takes no height and has no overflow. Move the comment to export-page.module.css or reword it for this class.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/library/library-page.module.css:108 · github-actions[bot] · 2026-12-02T06:49:53Z

| 👮 **Wachiman** | Stale comment left behind by the removed import strip |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The line 'NIW2-579: the Drop a video here strip, between the header and the toolbar.' sits above the stickyBar comment. This PR deletes the .importZone rule it described, so the comment now describes nothing. Delete it.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/video-picker.module.css:55 · github-actions[bot] · 2026-12-02T06:49:53Z

| 👮 **Wachiman** | Focused list item has no outline, only a faint background |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

.item:focus-visible sets outline: none (lines 55-58) and relies on the --bg-card-hover tint. The repo's other focus-visible rules draw a 2px accent outline, for example .manageTags:focus-visible in library-page.module.css:239-242 and .segment:focus-visible in export-stage.module.css:151-154. A keyboard user therefore sees only a faint change on the focused row. Add the same 2px accent outline.

<!-- wachi:finding -->

## apps/documentation/src/content/docs/backlog/index.mdx:33 · github-actions[bot] · 2026-12-02T06:49:53Z

| 👮 **Wachiman** | Prepare rows still read as current after Export replaces Prepare |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The new Export row (line 35) says it replaces Prepare, but the Prepare row (line 33) and the Prepare drop-zone row (line 34) still say 'Ready to validate, owner QA pending' with the green status. Mark them superseded by Export, or link the Export row from them.

<!-- wachi:finding -->
