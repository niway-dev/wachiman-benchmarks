# kaipu-bench-wachi-v3#133 [replay r3] feat(desktop): ready copy shows up in the Library; minimizable export widget - bot reviews

## github-actions[bot] · COMMENTED · 2026-12-02T06:45:06Z · commit e45c845

👮 **Wachiman** · 🟠 **1 to fix in this PR** · 6 questions for you · 9 to consider · whole PR at `e45c845`

| At a glance | |
| --- | --- |
| **Findings** | 🔴 0 blockers · 🟠 1 to fix · 🟡 9 to consider · ⚪ 0 for your information (10) · 6 Should · 4 Could |
| **Risk** | Low: no risk facts reported, no risky paths |
| **Needs a person** | 2 directions and 1 trade-off, in `sidebar.tsx:99`, `library-page.tsx:446` and `background-copy-toasts.md:42` |
| **Coverage** | 31 of 31 files reviewed, whole pull request |
| **Read first** | `ready-copy-card.tsx`, `export-status-cards.tsx`, `library-page.tsx`, `export-widget-state.ts`, `ready-copies.ts` |

### To fix (1)

| | Where | Finding |
| --- | --- | --- |
| 🟠 Fix · Should · 🐛 bug | [`ready-copy-card.tsx:80`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/e45c845143ba72f35fea4fac2f9d62a186dff986/apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.tsx#L80) | Acting on a Library ready card does not mark the copy seen |

<details><summary>To consider (9)</summary>

| | Where | Finding |
| --- | --- | --- |
| 🟡 Consider · Should · 📝 docs | [`export-runner.ts:80`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/e45c845143ba72f35fea4fac2f9d62a186dff986/apps/kaipu-record/src/renderer/src/features/video-editor/export/export-runner.ts#L80) | Job destination comment describes card copy that no longer exists |
| 🟡 Consider · Could · 🐛 bug | [`export-status-cards.tsx:199`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/e45c845143ba72f35fea4fac2f9d62a186dff986/apps/kaipu-record/src/renderer/src/features/status-cards/export-status-cards.tsx#L199) | Minimized pill: the button's aria-label hides the percentage from assistive tech |
| 🟡 Consider · Could · 🐛 bug | [`ready-copies.ts:98`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/e45c845143ba72f35fea4fac2f9d62a186dff986/apps/kaipu-record/src/renderer/src/features/video-editor/export/ready-copies.ts#L98) | Leaving the Library retires cards the Library never showed |
| 🟡 Consider · Should · 🐛 bug | [`library-page.tsx:446`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/e45c845143ba72f35fea4fac2f9d62a186dff986/apps/kaipu-record/src/renderer/src/pages/library/library-page.tsx#L446) | List view has no ready cards, destination tags or outlines |
| 🟡 Consider · Should · 📝 docs | [`background-copy-toasts.md:29`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/e45c845143ba72f35fea4fac2f9d62a186dff986/apps/documentation/src/content/docs/backlog/background-copy-toasts.md#L29) | Background-copy doc and its QA steps still name the pre-PR strings and ✕ behaviour |
| 🟡 Consider · Should · ❓ question | [`background-copy-toasts.md:42`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/e45c845143ba72f35fea4fac2f9d62a186dff986/apps/documentation/src/content/docs/backlog/background-copy-toasts.md#L42) | Does Show in Finder on the Library's ready card clear the unseen state? |
| 🟡 Consider · Could · 📜 rules | [`ready-copy-in-library.md:8`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/e45c845143ba72f35fea4fac2f9d62a186dff986/apps/documentation/src/content/docs/backlog/ready-copy-in-library.md#L8) | Status is 🟡 In progress for a feature whose work is complete and waiting on owner QA |
| 🟡 Consider · Should · 🧹 cleanup | [`en.json:1431`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/e45c845143ba72f35fea4fac2f9d62a186dff986/packages/i18n/messages/en.json#L1431) | destinationTag has no explicit archive case, unlike the other destination selects |
| 🟡 Consider · Could · 📜 rules | [`ready-copy-card.module.css:13`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/e45c845143ba72f35fea4fac2f9d62a186dff986/apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.module.css#L13) | New entrance animation and ring transition have no prefers-reduced-motion guard |

</details>

### Questions for you (6)

- [`sidebar.tsx:99`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/e45c845143ba72f35fea4fac2f9d62a186dff986/apps/kaipu-record/src/renderer/src/shell/sidebar.tsx#L99) · direction — Ready cards stay on the Library grid until the user closes them, opens the copy, or leaves the Library. Clearing them on first view would be simpler. The chosen model keeps the copy visible across scrolling and filters, and it is the author's product call.
- [`library-page.tsx:446`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/e45c845143ba72f35fea4fac2f9d62a186dff986/apps/kaipu-record/src/renderer/src/pages/library/library-page.tsx#L446) · trade-off — Ready cards and destination tags are added to the grid only. List view has neither, though the chip still counts the copies. Either extend the list rows or document the grid as the only place these show.
- [`background-copy-toasts.md:42`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/e45c845143ba72f35fea4fac2f9d62a186dff986/apps/documentation/src/content/docs/backlog/background-copy-toasts.md#L42) · direction — Whether Show in Finder and Drag on the Library's ready card should clear the unseen state (chip and outline) as the toast card does. The code and two comments disagree, and only the author can say which is intended.
- [`apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.tsx:76`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/e45c845143ba72f35fea4fac2f9d62a186dff986/apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.tsx#L76) · open question — Show in Finder and Drag on a Library ready card: Should these actions clear the unseen state on this card, as on the toast? And is a rejected reveal or drag handled in the main process? Files that would answer it: `apps/kaipu-record/src/main/index.ts`.
- [`apps/kaipu-record/src/renderer/src/shell/sidebar.tsx:96`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/e45c845143ba72f35fea4fac2f9d62a186dff986/apps/kaipu-record/src/renderer/src/shell/sidebar.tsx#L96) · open question — Navigate from the Library to any other route, or to a copy's page: Is the Sidebar mounted for the whole session, so the wasOnLibrary ref survives route changes? Files that would answer it: `apps/kaipu-record/src/renderer/src/shell/app-shell.tsx`.
- [`apps/kaipu-record/src/renderer/src/features/status-cards/status-stack.module.css:19`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/e45c845143ba72f35fea4fac2f9d62a186dff986/apps/kaipu-record/src/renderer/src/features/status-cards/status-stack.module.css#L19) · open question — Export cards placed bottom right, fixed, above the status bar: Does the bottom-right stack cover any control that is reachable on the Editor, Prepare or Library pages? Files that would answer it: `apps/kaipu-record/src/renderer/src/features/status-cards/status-card.tsx`.

<details><summary>What the change connects to (14 closed, 3 open)</summary>

Questions the reviewer answered about what this change does to the running product. The engine checked that the cited lines exist, not that the answers are true.

**Open: the reviewer could not close these**

- Show in Finder and Drag on a Library ready card (`apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.tsx:76`) — Should these actions clear the unseen state on this card, as on the toast? And is a rejected reveal or drag handled in the main process? Files that would answer it: `apps/kaipu-record/src/main/index.ts`.
- Navigate from the Library to any other route, or to a copy's page (`apps/kaipu-record/src/renderer/src/shell/sidebar.tsx:96`) — Is the Sidebar mounted for the whole session, so the wasOnLibrary ref survives route changes? Files that would answer it: `apps/kaipu-record/src/renderer/src/shell/app-shell.tsx`.
- Export cards placed bottom right, fixed, above the status bar (`apps/kaipu-record/src/renderer/src/features/status-cards/status-stack.module.css:19`) — Does the bottom-right stack cover any control that is reachable on the Editor, Prepare or Library pages? Files that would answer it: `apps/kaipu-record/src/renderer/src/features/status-cards/status-card.tsx`.

**Closed, with the lines they rest on**

- Show in Finder on the Library ready card (`apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.tsx:80`) — Finder opens on the file. The ready card stays on the grid, and the N copies ready chip and the outline stay. If it fails: The promise is discarded with void, as in the sibling. A reveal failure is silent. The main handler awaits vault.filePath and calls shell.showItemInFolder (apps/kaipu-record/src/main/library/index.ts… Evidence: `apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.tsx:80`, `apps/kaipu-record/src/renderer/src/features/status-cards/export-status-cards.tsx:280-283`, `apps/kaipu-record/src/renderer/src/features/video-editor/export/ready-copies.ts:9-11`, `apps/kaipu-record/src/main/library/index.ts:142-144`.
- Drag the file out from the Library ready card (`apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.tsx:90-94`) — A native drag starts. The chip and outline stay after the drop (see finding 1). If it fails: startFileDrag is ipcRenderer.send, with no reply. Main returns early on a non-string id or an id with a path separator, then awaits vault.filePath inside a void async block (apps/kaipu-record/src/mai… Evidence: `apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.tsx:90-94`, `apps/kaipu-record/src/renderer/src/features/status-cards/export-status-cards.tsx:287-296`, `apps/kaipu-record/src/main/library/index.ts:161-165`.
- Open the copy from its ready card (poster or file name) (`apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.tsx:50`) — The copy's detail page opens and the copy stops being unseen. If it fails: None synchronous. Evidence: `apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.tsx:50`, `apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.tsx:70`, `apps/kaipu-record/src/renderer/src/pages/library/library-page.tsx:415-418`, `apps/kaipu-record/src/renderer/src/shell/sidebar.tsx:97-98`.
- Close (x) on the Library ready card (`apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.tsx:103-109`) — The card goes and the regular card returns, outlined. If it fails: None. Evidence: `apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.tsx:103-109`, `apps/kaipu-record/src/renderer/src/pages/library/library-page.tsx:419`, `apps/kaipu-record/src/renderer/src/features/video-editor/export/ready-copies.ts:88-91`.
- Leaving the Library retires its ready cards (route watch) (`apps/kaipu-record/src/renderer/src/shell/sidebar.tsx:99-103`) — On the next Library visit, the ready cards are gone and the plain grid shows. A copy that finished in between gets its card. If it fails: Cards for copies a filter hid are retired too (finding 4). The ref survives because the Sidebar is mounted on every page (sidebar.tsx:90). Evidence: `apps/kaipu-record/src/renderer/src/shell/sidebar.tsx:90-103`, `apps/kaipu-record/src/renderer/src/features/video-editor/export/ready-copies.ts:97-100`, `apps/kaipu-record/src/renderer/src/pages/library/library-page.tsx:126-132`.
- Minimize the export widget to its pill (`apps/kaipu-record/src/renderer/src/features/status-cards/export-status-cards.tsx:152-154`) — The widget becomes a pill. The choice holds for the session, and the next export opens as a pill. If it fails: If sessionStorage throws, the choice stays in memory (export-widget-state.ts:31-33). Only the renderer's storage is written. No user data is involved. Evidence: `apps/kaipu-record/src/renderer/src/features/status-cards/export-status-cards.tsx:152-154`, `apps/kaipu-record/src/renderer/src/features/status-cards/export-widget-state.ts:25-35`, `apps/kaipu-record/src/renderer/src/features/status-cards/export-widget-state.ts:10-16`.
- Expand the pill back to the full widget (`apps/kaipu-record/src/renderer/src/features/status-cards/export-status-cards.tsx:199-204`) — The full progress card returns with Cancel. If it fails: None beyond the accessibility gap in finding 3. Evidence: `apps/kaipu-record/src/renderer/src/features/status-cards/export-status-cards.tsx:199-204`, `apps/kaipu-record/src/renderer/src/features/status-cards/export-widget-state.ts:25-35`.
- Error card shown in full even while minimized (`apps/kaipu-record/src/renderer/src/features/status-cards/export-status-cards.tsx:43-44`) — A failed export shows Retry and Close in full, minimized or not. If it fails: None. Evidence: `apps/kaipu-record/src/renderer/src/features/status-cards/export-status-cards.tsx:40-44`.
- Runner records the finished copy's destination and size for the Library card (`apps/kaipu-record/src/renderer/src/features/video-editor/export/export-runner.ts:450-454`) — The Library ready card shows the destination tag, the size and the upload label. If it fails: noteFinishedCopy is memory-only. A relaunch drops the pending cards, which the header documents. Evidence: `apps/kaipu-record/src/renderer/src/features/video-editor/export/export-runner.ts:447-457`, `apps/kaipu-record/src/renderer/src/features/video-editor/export/ready-copies.ts:67-73`.
- Library grid reads each copy's destination (job first, then the sidecar) (`apps/kaipu-record/src/renderer/src/pages/library/library-page.tsx:414`) — Copies show For YouTube and similar on the poster and in the Prepare panel. If it fails: A missing export record gives null, so no tag is shown (copy-destination.ts:14). The sidecar read itself is in another part. Evidence: `apps/kaipu-record/src/renderer/src/pages/library/library-page.tsx:414`, `apps/kaipu-record/src/renderer/src/pages/library/library-page.tsx:428`, `apps/kaipu-record/src/renderer/src/features/prepare/copy-destination.ts:13-30`, `apps/kaipu-record/src/renderer/src/features/prepare/components/master-copies-panel.tsx:109`.
- Minimize the export progress widget (−) to a pill (`apps/kaipu-record/src/renderer/src/features/status-cards/export-status-cards.tsx:152`) — A pill with a progress ring, bottom right, in place of the card while the export is running (export-status-cards.tsx:40-42, 189-226). If it fails: An error status always shows the full card (export-status-cards.tsx:43, 103-122). If storage is unavailable the choice is held in memory only (export-widget-state.ts:13-15, 31-33). Evidence: `apps/kaipu-record/src/renderer/src/features/status-cards/export-status-cards.tsx:40-43`, `apps/kaipu-record/src/renderer/src/features/status-cards/export-status-cards.tsx:152-153`, `apps/kaipu-record/src/renderer/src/features/status-cards/export-status-cards.tsx:189-226`, `apps/kaipu-record/src/renderer/src/features/status-cards/export-widget-state.ts:10-23`, `apps/kaipu-record/src/renderer/src/features/status-cards/export-widget-state.ts:42-44`.
- Open a copy from its Library ready card (poster or file name) (`apps/kaipu-record/src/renderer/src/pages/library/library-page.tsx:415`) — The copy's page opens. On return the card is gone and the copy's regular card is not outlined. If it fails: None in this path beyond navigate. Evidence: `apps/kaipu-record/src/renderer/src/pages/library/library-page.tsx:415-418`, `apps/kaipu-record/src/renderer/src/features/status-cards/export-status-cards.tsx:257-265`, `apps/kaipu-record/src/renderer/src/features/video-editor/export/ready-copies.ts:76-79`.
- ✕ on a Library ready card (`apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.tsx:103`) — The regular card returns with the pink outline (ready-copies.ts:87-91). If it fails: None: a synchronous state update. Evidence: `apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.tsx:103-110`, `apps/kaipu-record/src/renderer/src/pages/library/library-page.tsx:419`, `apps/kaipu-record/src/renderer/src/features/video-editor/export/ready-copies.ts:87-91`.
- Destination tag on a grid card's poster (`apps/kaipu-record/src/renderer/src/pages/library/library-page.tsx:428`) — FOR YOUTUBE and similar on the poster of copies made for a destination. If it fails: No sidecar fingerprint, or a non-whole fingerprint, gives null and no tag (copy-destination.ts:13-17, 23-30). Evidence: `apps/kaipu-record/src/renderer/src/pages/library/library-page.tsx:414`, `apps/kaipu-record/src/renderer/src/pages/library/library-page.tsx:428`, `apps/kaipu-record/src/renderer/src/features/prepare/copy-destination.ts:13-30`, `apps/kaipu-record/src/renderer/src/features/prepare/components/master-copies-panel.tsx:9`, `apps/kaipu-record/src/renderer/src/features/prepare/components/master-copies-panel.tsx:109`, `apps/kaipu-record/src/renderer/src/features/prepare/components/destination-tag.tsx:16-19`.

</details>

<details><summary>What the reviewer checked</summary>

**Batch 1 of 2.** Part 1 of PR #133 (ready-to-upload cards in the Library, the minimizable export widget, destination tags on copies) is mostly sound, and I found no blocker. The one defect that matters: the Library's ready card does not mark its copy as seen when the user reveals or drags the file. The export card does, and the store's own contract says it should. The other four findings are consider-level: a stale comment, a screen-reader gap in the minimized pill, a card that can be lost after filtering, and no ready cards or destination tags in list view. I read every file in the part. The i18n select messages all have an other branch, so the "export" and "other" fallbacks resolve safely. The tests match what their names say and the i18n strings. No accepted ADR covers these surfaces. Nothing was built or run.

**Batch 2 of 2.** Part 2 of 2 covers CSS, docs and i18n for the ready-copy card and the minimizable export widget. There are no blockers. The i18n keys the components use all exist in both catalogs, the removed keys (hide, readyDragToUpload) have no references left, the colours match destination-logo.module.css, and every class in the new CSS modules is referenced. Findings: the background-copy doc's how-to-validate steps and body name strings and ✕ behaviour that this PR removed (consider). The doc's claim that Show in Finder and drag clear the unseen state does not hold for the Library's ready card, which never calls markCopySeen (question, consider). The destinationTag message lacks an explicit archive case that the other selects have (consider). The new arrive animation and ring transition have no reduced-motion guard (consider). The in-progress status on the new doc is arguable under CLAUDE.md's legend (consider). The bottom-right stack's overlap with other pages' controls and the sidebar ref surviving a remount are left open in contracts.

</details>

<details><summary>Coverage by batch</summary>

| Batch | Files | Lines | Highest risk | Status | Turns | Cost (estimate) |
| --- | --- | --- | --- | --- | --- | --- |
| Batch 1 of 2 | 22 | 835 | 4 | reviewed | 31 | $0.21 |
| Batch 2 of 2 | 9 | 427 | 1 | reviewed | 35 | $0.16 |

</details>

<details><summary>Details of findings with no thread (3)</summary>

**Job destination comment describes card copy that no longer exists (confidence high)** ([`export-runner.ts:80`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/e45c845143ba72f35fea4fac2f9d62a186dff986/apps/kaipu-record/src/renderer/src/features/video-editor/export/export-runner.ts#L80))

The comment on ExportJobInfo.destination (lines 79-83) quotes Preparing your YouTube copy and says the cards call an editor export your export. The progress card now reads Exporting for YouTube and Exporting your video (apps/kaipu-record/src/renderer/src/features/status-cards/export-status-cards.test.tsx:80 and 91). Update the quoted wording.

**Background-copy doc and its QA steps still name the pre-PR strings and ✕ behaviour (confidence high)** ([`background-copy-toasts.md:29`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/e45c845143ba72f35fea4fac2f9d62a186dff986/apps/documentation/src/content/docs/backlog/background-copy-toasts.md#L29))

The body still describes the UI this PR replaces. The progress title is now “Exporting for YouTube” (en.json:1413), not “Preparing your YouTube copy…”. The mono line is now “38%” with a separate “Keep working” note (en.json:1414-1426). The ready title is “YouTube copy ready” (en.json:1418). The ready card's drag button is destination-specific (en.json:1430), and “Drag to upload” (readyDragToUpload) was removed. ✕ on the progress card now minimizes to a pill (export-status-cards.tsx:152-153), not hides. The banner at lines 16-18 covers only the ✕ and the card placement. How-to-validate steps 1, 2, 5 and 6 and the frontmatter description (line 3, “The progress card hides without cancelling”) therefore name strings and behaviour QA will not find. Update the body and steps, or the banner should say which parts are superseded.

**Does Show in Finder on the Library's ready card clear the unseen state? (confidence high)** ([`background-copy-toasts.md:42`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/e45c845143ba72f35fea4fac2f9d62a186dff986/apps/documentation/src/content/docs/backlog/background-copy-toasts.md#L42))

Line 42 says the chip and the outline clear “when it is opened (its page, Show in Finder, or a drag)”. The new Library ready card does not do that. ready-copy-card.tsx:76-84 (revealLocalRecording) and :85-98 (startFileDrag) never call markCopySeen. The toast's ready card does call it (export-status-cards.tsx:280-282 and :292-294), and ready-copies.ts:10-11 says acting on the ready card clears the copy. So after Show in Finder from the Library card, the “1 copy ready” chip and the pink outline stay until the card is opened or closed. Which is intended? If the toast behaviour is the rule, markCopySeen belongs in ready-copy-card.tsx. If not, this line and the comment in ready-copies.ts need to change.

</details>

<sub>Answer a finding in its thread: `Verdict: correct` or `Verdict: wrong`, and why.</sub>

<sub>Claude Haiku 5.5 via Claude Code 2.1.304 · effort high · review · 2 batches · 42 in / 112k out / 1.9M cache read / 290k cache write · Claude subscription: API-equivalent estimate, not a bill · $0.37</sub>

<!-- wachi:review -->

<!-- wachiman sha=e45c845143ba72f35fea4fac2f9d62a186dff986 -->

<!-- wachi:state eyJmb3JtYXQiOiJ3YWNoaW1hbi5yZXZpZXctc3RhdGUvMSIsImVuZ2luZSI6IjEuMjIuMCIsImhlYWQiOiJlNDVjODQ1MTQzYmE3MmYzNWZlYTRmYWMyZjlkNjJhMTg2ZGZmOTg2IiwiYXR0ZW1wdCI6IjJiMmYyODdjLTYzMDItNDYzZC05MTcwLWMyYWY3YjM3MWEyMCIsInN0YXR1cyI6ImNvbXBsZXRlIiwicmVhc29uIjpudWxsLCJmaW5kaW5ncyI6eyJ0b3RhbCI6MTAsImJ5X3NldmVyaXR5Ijp7ImJsb2NrZXIiOjAsImZpeCI6MSwiY29uc2lkZXIiOjksImluZm8iOjB9LCJieV9wbGFjZW1lbnQiOnsiaW5saW5lIjo3LCJib2R5IjowLCJvdXRzaWRlX2RpZmYiOjN9LCJ1bnRocmVhZGVkX2Jsb2NraW5nIjowfX0 -->

<!-- wachi:attempt id=2b2f287c-6302-463d-9170-c2af7b371a20 -->
