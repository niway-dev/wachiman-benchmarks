# kaipu-bench-wachi-v3#136 [replay r3] feat(desktop): Export screen with its own rail entry (replaces Prepare) - bot inline comments

## apps/kaipu-record/src/renderer/src/pages/export/export-page.tsx:337 · github-actions[bot] · 2026-12-02T06:48:22Z

| 👮 **Wachiman** | Bottom-row cards drop the 'up to' wording the stage keeps for the same copy |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

DestinationRow is given sizeText: estimateText (line 337). estimateText (lines 241-244) only returns '~X MB' or 'Full size'. The sizeText function at lines 245-248 adds 'up to ~X MB' for up-to plans, and the stage uses that one (line 321). YouTube, Vertical and Square are up-to: sizeKindOf returns up-to for any preset with a canvas (apps/kaipu-record/src/renderer/src/features/video-editor/export/export-size.ts:34-37; the kind is described at lines 28-29). So the YouTube card reads '~570 MB' while the stage for the same destination reads 'up to ~570 MB'. The DestinationSizes.sizeText contract says it returns the 'up to' form (apps/kaipu-record/src/renderer/src/pages/export/destination-row.tsx:13). Fix: pass sizeText instead of estimateText at line 337.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/prepare/destinations.ts:71 · github-actions[bot] · 2026-12-02T06:48:22Z

| 👮 **Wachiman** | An Email copy is saved as a chat copy, so Recent exports names it Chat |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

Email uses chat's preset (line 71). The saved copy records only the preset and the fingerprint, not the destination (apps/kaipu-record/src/shared/types/library-storage.ts:49; the runner writes exportPreset at apps/kaipu-record/src/renderer/src/features/video-editor/export/export-runner.ts:449). destinationOfPreset returns the first match in DESTINATION_IDS, which is chat (lines 42-43 and 102-107). So apps/kaipu-record/src/renderer/src/pages/export/recent-exports.tsx:65 labels a finished Email copy 'Slack · Discord' with the chat logo. While the copy is running the same row shows Email (recent-exports.tsx:50), so the name changes when it finishes. The Email card also reads 'Ready' and 'Open the copy you have' from a chat copy (export-page.tsx:338 and :251). The file content is identical, so the reuse is sound; the name is what is wrong. The comments document the sharing (lines 12-13 and 70). Question for the author: should the copy record its destination so the list can name it, or is 'Chat' acceptable for an Email file?

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-page.tsx:375 · github-actions[bot] · 2026-12-02T06:48:22Z

| 👮 **Wachiman** | Enter exports from the picker's background, unlike the arrow keys |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

destinationStep skips keys inside [role='dialog'] (line 364), but isPrimaryEnter does not (lines 375-386). With the Change video or Pick from Library list open, a click on its empty area (a non-focusable div inside the root) leaves focus on body. Enter then runs primary() (lines 279-282) and starts a background encode of the selected destination without the user choosing a video. No data is lost, but the user did not ask for it. Add the same dialog guard to isPrimaryEnter.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-copy.ts:8 · github-actions[bot] · 2026-12-02T06:48:22Z

| 👮 **Wachiman** | Comment says the recording page and status cards use DESTINATION_COPY; nothing in head imports it |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The comment says Prepare's list names (DESTINATION_COPY) are kept by the recording page and the status cards. In head the only importer is apps/kaipu-record/src/renderer/src/features/prepare/components/master-copies-panel.tsx:11. Correct the comment to name the actual caller.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-stage.tsx:88 · github-actions[bot] · 2026-12-02T06:48:22Z

| 👮 **Wachiman** | Stage no longer shows what changes for the copy (fps cap, sound) or the per-destination why |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | ❓ question |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The deleted DestinationDetail (pages/prepare/destination-detail.tsx, removed in this PR) had a "What changes" card: size, picture, smoothness, sound and length, plus a per-destination "why" paragraph (DESTINATION_COPY[d].why). This stage keeps the size and picture, but the smoothness cap and the sound treatment are not shown anywhere on the Export screen: no renderer code reads `plan.smoothness` outside the planner (features/prepare/destinations.ts:205-215), and the `soundStudio` / `soundStandard` / `changeSmoothness` strings have no consumer left. The fps cap is real: destinations.test.ts:106-112 expects GitHub's copy capped to 24 fps, so a 60 fps recording will export at 24 fps with nothing on screen saying so. The group sentence (GROUP_SENTENCE, line 88) replaces the per-destination why. The PR body says the screen is "restyled, not rewritten" and does not list this removal. Was dropping it intended? If not, the cap and the sound treatment should come back on the stage.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-stage.tsx:240 · github-actions[bot] · 2026-12-02T06:48:22Z

| 👮 **Wachiman** | Fill / Fit explanation is only a tooltip, and the preview is gone |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The old ShapeCard (destination-detail.tsx, removed) showed the Fill / Fit hint as visible text under the choice, and a FramingPreview still of each option. Here the hint exists only as the `title` attribute on each radio (line 240). Touch users and keyboard-only users do not get a tooltip, and assistive tech does not reliably announce it, so nobody can see that Fill "cuts off the edges" before picking it. FramingPreview is no longer rendered on the Export screen (its remaining user is features/video-editor/components/export-sheet.tsx:450). The PR body does not mention dropping the preview. Suggest rendering the hint as visible text under the radio group, as the old card did.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-stage.tsx:201 · github-actions[bot] · 2026-12-02T06:48:22Z

| 👮 **Wachiman** | Radio groups have role=radio but no arrow-key movement |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The YouTube 1440p / 4K group (lines 200-218) and the Fill / Fit group (lines 233-248) use role="radio" buttons with no keydown handler, and nothing else in pages/export moves selection with arrows. The global key handler in export-page.tsx:278-298 deliberately ignores arrows inside a radiogroup (destinationStep returns null for them, export-page.tsx:363), and the comment at export-page.tsx:352-355 says those groups "answer their own arrows". They don't, so arrow keys do nothing there; only Tab reaches each choice. The same structure existed in the deleted destination-detail.tsx, so this predates the PR, but the comment in the new export page now states it as fact. Either implement the roving arrow handling, or correct the comment.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/library/library-page.test.tsx:80 · github-actions[bot] · 2026-12-02T06:48:22Z

| 👮 **Wachiman** | Library no longer stops a video dropped on the window from navigating the app |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The Library lost its only file-drop handler. library-page.tsx:53-54 says outside videos now come in through Export, and the window drop listener (use-file-drop.ts:40-51) is mounted only by usePrepareImport (export-page.tsx:85). A grep of apps/kaipu-record for will-navigate found nothing, and the only setWindowOpenHandler (src/main/index.ts:400) does not cover drops. use-file-drop.ts:9-11 states the hazard: a file dropped where nothing handles it makes Electron navigate the window to that file. So a video dropped on the Library most likely replaces the app window with the file. The test passes either way, because it only checks that no import ran. Fix: keep a file-drop default-prevention on the Library (no import), and have this test assert the drop was prevented, as dropFiles does in export-page.test.tsx:410-417 (fireEvent.drop returns false when a listener called preventDefault). Not verified: whether a guard exists outside apps/kaipu-record/src or at runtime.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-page.test.tsx:310 · github-actions[bot] · 2026-12-02T06:48:22Z

| 👮 **Wachiman** | 'Change video' test does not check that the other video is shown |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The 'Other take' item is recording({ assetId: 'asset-3', ... }), which keeps the base fixture's local record (local.id 'rec-1', local.assetId 'asset-1'). The screen is keyed on preparable.id (export-page.tsx:152), so this fixture cannot show a change of screen. The assertions (lines 315-316) only check the URL and the ?to= search, so the test would still pass if the header kept showing 'Demo'. Give the second item its own local record, as imported() does at lines 390-401, and assert the new title in the heading.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-page.module.css:4 · github-actions[bot] · 2026-12-02T06:48:22Z

| 👮 **Wachiman** | Sizing comment names the wrong window size |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The comment says the page is sized for the window the app opens at (900 × 670, createWindow in main). In apps/kaipu-record/src/shared/window-size.ts:50 the `main` preset, which /export uses (presetForPath, window-size.ts:82-87), opens at 1040 × 760; 900 × 670 is its minWidth/minHeight. The 828 × 614 budget still holds at the minimum, so only the stated opening size is wrong. I did not read createWindow itself to confirm it applies the preset.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/shell/sidebar.test.tsx:39 · github-actions[bot] · 2026-12-02T06:48:22Z

| 👮 **Wachiman** | Test name claims two cases, asserts one |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The test is named 'is active on Export with and without a video', but it only renders /export/asset-1 (line 40). The no-video route /export (ROUTES.exportNew, already in this file's router at line 19) is never asserted as active. Either render both paths or rename the test.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/export/export-stage.module.css:3 · github-actions[bot] · 2026-12-02T06:48:22Z

| 👮 **Wachiman** | Header comment names the minimum window as the default, and credits the wrong element with scrolling |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The comment says the stage is sized to fit "the default 900 × 670 window" and that it "scrolls on its own, never the page". 900 × 670 is the main preset's minimum (apps/kaipu-record/src/shared/window-size.ts:50: width 1040, height 760, minWidth 900, minHeight 670); the default window is 1040 × 760. The scrolling is done by the outer section `.stage` in apps/kaipu-record/src/renderer/src/pages/export/export-page.module.css:18-23 (overflow-y auto), not by this module's `.stage` (line 6), which sets no overflow. Two modules now each have a `.stage` class for different elements, which makes the comment easy to misread. Reword the comment to say the minimum, and name the scroll container.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/library/library-page.module.css:108 · github-actions[bot] · 2026-12-02T06:48:22Z

| 👮 **Wachiman** | Orphaned comment for the removed import strip |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧹 cleanup |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The `.importZone` rule was deleted in this change, but its comment `NIW2-579: the "Drop a video here" strip, between the header and the toolbar.` stays at line 108, directly under the Toolbar section heading. It now describes nothing in the file. Delete it.

<!-- wachi:finding -->

## apps/documentation/src/content/docs/backlog/export-screen.md:65 · github-actions[bot] · 2026-12-02T06:48:22Z

| 👮 **Wachiman** | Doc says the estimates live in features/prepare, but they do not |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The "Code layout" bullet says the shared logic "stays in `features/prepare/` (destinations, estimates, `usePrepareCopy`, `usePrepareImport`)". There is no estimates module under features/prepare (its files are destinations.ts, destination-copy.ts, use-prepare-copy.ts, use-prepare-import.ts, prepare-path.ts). The estimate and size logic is in features/video-editor/export/ (export-size, export-presets), which destinations.ts imports from (apps/kaipu-record/src/renderer/src/features/prepare/destinations.ts:32-35) and export-stage.tsx imports from as well. Name the real location, or drop "estimates" from the list.

<!-- wachi:finding -->
