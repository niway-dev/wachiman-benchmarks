# kaipu-bench-wachi-v3#125 [replay] feat(desktop): float "Your video is ready" outside the app window - bot reviews

## github-actions[bot] · COMMENTED · 2026-12-02T06:43:31Z · commit b2705a9

👮 **Wachiman** · 🟠 **3 to fix in this PR** · 6 questions for you · 4 to consider · whole PR at `b2705a9`

| At a glance | |
| --- | --- |
| **Findings** | 🔴 0 blockers · 🟠 3 to fix · 🟡 4 to consider · ⚪ 0 for your information (7) · 4 Should · 3 Could |
| **Risk** | High: top fact `public-contract` at `preload/index.ts:244`, see Risk facts |
| **Needs a person** | 3 trade-offs, in `recording-ready-window.ts:89`, `library-detail-page.tsx:134` and `library-detail-page.tsx:140` |
| **Coverage** | 28 of 28 files reviewed, whole pull request |
| **Read first** | `preload/index.ts`, `recording-ready.ts`, `electron-api.ts`, `ipc.ts`, `recording-ready-window.ts` |

### To fix (3)

| | Where | Finding |
| --- | --- | --- |
| 🟠 Fix · Should · 🐛 bug | [`main/index.ts:900`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/main/index.ts#L900) | Floating card's Open or chip un-hides the main window during a take |
| 🟠 Fix · Should · 🐛 bug | [`recording-ready-window.ts:265`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/main/recording/recording-ready-window.ts#L265) | A failed card load is silent: show() still reports success, so the in-app card never appears |
| 🟠 Fix · Should · 🐛 bug | [`app-root.tsx:31`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/renderer/src/shell/app-root.tsx#L31) | A card action during a new take shows the main window over the recording |

### To consider (4)

| | Where | Finding |
| --- | --- | --- |
| 🟡 Consider · Could · 📝 docs | [`recording-ready-window.ts:181`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/main/recording/recording-ready-window.ts#L181) | Comment cites a hub page that does not exist in the docs |
| 🟡 Consider · Should · 🧪 tests | [`recording-ready-window.test.ts:115`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/main/recording/recording-ready-window.test.ts#L115) | Test name claims a focus behaviour that its assertions do not check |
| 🟡 Consider · Could · ❓ question | [`library-detail-page.tsx:134`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx#L134) | Going Back to the recording's page floats the card again |
| 🟡 Consider · Could · 🐛 bug | [`library-detail-page.tsx:140`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx#L140) | The card waits on the file read with no timeout |

### Questions for you (6)

- [`recording-ready-window.ts:89`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/main/recording/recording-ready-window.ts#L89) · trade-off — The card has no timer and survives the next take until the user acts. That is a product choice ("the question is the point") with a cost: a card left up can act on the main window during a later take (finding on index.ts:900). Whether the card should close when a take starts is a product decision the code cannot settle.
- [`library-detail-page.tsx:134`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx#L134) · trade-off — Whether a remount under the same history entry should ask again is a product decision. The code asks again on Back. A person must decide whether the revisit counts as a new arrival.
- [`library-detail-page.tsx:140`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx#L140) · trade-off — Gating the floating card on the file read means it opens with its numbers but appears later and depends on the read settling. A person must decide whether a card that appears late, or not at all if the read hangs, is acceptable.
- [`apps/kaipu-record/src/renderer/src/features/recording-ready/use-recording-ready-hand-offs.ts:16`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/renderer/src/features/recording-ready/use-recording-ready-hand-offs.ts#L16) · open question — Prepare hand-off path for a chip or More places (`preparePath(assetId, destination)`): Does the in-app openPrepare do more than preparePath with the same arguments (for example a navigation option or a state write)? Files that would answer it: `apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx`, `apps/kaipu-record/src/renderer/src/features/prepare/prepare-path.ts`.
- [`apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx:141`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx#L141) · open question — Recording page asks main to float the card once the file has been read: Can the file read hang without settling? probeSource has no timeout (probe-source.ts:28-45); its catch only covers rejections. Files that would answer it: `apps/kaipu-record/src/renderer/src/features/video-editor/export/probe-source.ts`, `apps/kaipu-record/src/renderer/src/features/prepare/use-prepare-copy.ts`.
- [`apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx:134`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx#L134) · open question — Back to the recording's history entry remounts the page and asks again: Should a revisit of the same history entry count as a new arrival? The author's comments say once per arrival, and the code does not match that for Back. Files that would answer it: `apps/kaipu-record/src/renderer/src/features/recording-ready/use-floating-ready-card.ts`, `apps/kaipu-record/src/renderer/src/shell/app-root.tsx`.

### Risk facts

- `public-contract` · [`preload/index.ts:244`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/preload/index.ts#L244) — The shared preload exposes `showRecordingReady` and `recordingReadyCard` to every window's renderer, and any renderer can call `showRecordingReady` to create a new always-on-top BrowserWindow; the payload is validated in main (recording-ready-window.ts:105) but the window's creation is not gated.
- `electron-api.ts` — a contract more than one side imports
- `ipc.ts` — a contract more than one side imports
- `recording-ready.ts` — a contract more than one side imports

<details><summary>What the change connects to (12 closed, 3 open)</summary>

Questions the reviewer answered about what this change does to the running product. The engine checked that the cited lines exist, not that the answers are true.

**Open: the reviewer could not close these**

- Prepare hand-off path for a chip or More places (`preparePath(assetId, destination)`) (`apps/kaipu-record/src/renderer/src/features/recording-ready/use-recording-ready-hand-offs.ts:16`) — Does the in-app openPrepare do more than preparePath with the same arguments (for example a navigation option or a state write)? Files that would answer it: `apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx`, `apps/kaipu-record/src/renderer/src/features/prepare/prepare-path.ts`.
- Recording page asks main to float the card once the file has been read (`apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx:141`) — Can the file read hang without settling? probeSource has no timeout (probe-source.ts:28-45); its catch only covers rejections. Files that would answer it: `apps/kaipu-record/src/renderer/src/features/video-editor/export/probe-source.ts`, `apps/kaipu-record/src/renderer/src/features/prepare/use-prepare-copy.ts`.
- Back to the recording's history entry remounts the page and asks again (`apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx:134`) — Should a revisit of the same history entry count as a new arrival? The author's comments say once per arrival, and the code does not match that for Back. Files that would answer it: `apps/kaipu-record/src/renderer/src/features/recording-ready/use-floating-ready-card.ts`, `apps/kaipu-record/src/renderer/src/shell/app-root.tsx`.

**Closed, with the lines they rest on**

- Main window asks for the floating card (`recording-ready:show` invoke) (`apps/kaipu-record/src/renderer/src/features/recording-ready/use-floating-ready-card.ts:26`) — The card floats top-right on the recorded display, or the in-app card shows when the window cannot open. If it fails: A failed window load or a dead card renderer still returns true, so the in-app card is never shown (see finding on recording-ready-window.ts:265). Evidence: `apps/kaipu-record/src/renderer/src/features/recording-ready/use-floating-ready-card.ts:26-28`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:134-147`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:108-112`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:258-268`.
- Card press (chip, Edit first, Open, ✕, Escape) reaches main (`recording-ready:action`) and main acts on it (`apps/kaipu-record/src/main/recording/recording-ready-window.ts:122-126 and 166-172`) — The card disappears and the main window comes to the front on the chosen route. If it fails: When a take is active the main window is shown and focused mid-recording (see finding on index.ts:900). Evidence: `apps/kaipu-record/src/main/recording/recording-ready-window.ts:122-126`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:166-172`, `apps/kaipu-record/src/main/index.ts:899-901`, `apps/kaipu-record/src/main/index.ts:475-478`, `apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx:269-274`.
- Main sends the hand-off to the main window and the renderer navigates (`recording-ready:open`) (`apps/kaipu-record/src/renderer/src/features/recording-ready/use-recording-ready-hand-offs.ts:28-34`) — The main window opens on Prepare, the editor or the recording's detail page. If it fails: If the main renderer never reports appReady, the queued hand-off is never delivered and the window stays on its current page; the card has already closed. Evidence: `apps/kaipu-record/src/renderer/src/features/recording-ready/use-recording-ready-hand-offs.ts:13-22`, `apps/kaipu-record/src/renderer/src/features/recording-ready/use-recording-ready-hand-offs.ts:28-34`, `apps/kaipu-record/src/renderer/src/pages/editor/editor-routes.tsx:61`, `apps/kaipu-record/src/main/index.ts:145-150`, `apps/kaipu-record/src/main/index.ts:747-753`.
- Card reports its height (`recording-ready:resize`) and main fits the window (`apps/kaipu-record/src/renderer/src/features/recording-ready/recording-ready-card.tsx:41-53`) — The window tracks the card's height as it changes. If it fails: Non-positive or non-finite heights are ignored (recording-ready-window.ts:116); without ResizeObserver the height is reported once. Evidence: `apps/kaipu-record/src/renderer/src/features/recording-ready/recording-ready-card.tsx:41-53`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:113-121`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:218-226`.
- ✕ or Escape on the floating card (`recording-ready:action` with dismiss) (`apps/kaipu-record/src/renderer/src/features/recording-ready/recording-ready-card.tsx:31-38 and 67`) — The card hides and the main window is left where it is. Evidence: `apps/kaipu-record/src/renderer/src/features/recording-ready/recording-ready-card.tsx:31-38`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:150-155`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:166-172`, `apps/kaipu-record/src/shared/types/recording-ready.ts:91-106`.
- A new take starts while a card may still be up (`recording-ready:show` is not called and the card is not closed) (`apps/kaipu-record/src/main/recording/recording-hub.ts:647-649`) — The card stays up, and its actions after the take starts bring the main window forward mid-take. If it fails: The main window is shown mid-recording and captured (see finding on index.ts:900). Evidence: `apps/kaipu-record/src/main/recording/recording-hub.ts:647-649`, `apps/kaipu-record/src/main/index.ts:842-846`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:150-155`, `apps/kaipu-record/src/main/index.ts:475-478`.
- Hub records the take's display (`lastTakeDisplayId`) for the card's position (`apps/kaipu-record/src/main/recording/recording-hub.ts:646`) — The card opens on the display that was recorded. If it fails: A window take or an unknown display gives null, and the card uses the display under the pointer (recording-ready-window.ts:237-244). Evidence: `apps/kaipu-record/src/main/recording/recording-hub.ts:646`, `apps/kaipu-record/src/main/recording/recording-hub.ts:666`, `apps/kaipu-record/src/main/recording/recording-hub.ts:711-713`, `apps/kaipu-record/src/main/recording/recording-hub.ts:806`, `apps/kaipu-record/src/main/index.ts:898`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:237-244`.
- In-app card's Open still dismisses (no onOpen passed) (`apps/kaipu-record/src/renderer/src/features/status-cards/post-recording-card.tsx:122-125`) — Unchanged on the recording page. Evidence: `apps/kaipu-record/src/renderer/src/features/status-cards/post-recording-card.tsx:122-125`, `apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx:263-277`.
- Quit disposes the floating card (`appShutdown` registration) (`apps/kaipu-record/src/main/index.ts:1093`) — No card appears after quit has begun. Evidence: `apps/kaipu-record/src/main/index.ts:1092-1093`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:134-135`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:157-163`.
- Card hand-off navigates the main window (chip, Open, Edit first) (`apps/kaipu-record/src/renderer/src/shell/app-root.tsx:31`) — The window can briefly show the previous route before the target page. If it fails: No data is lost. The window shows a wrong page for a moment. Evidence: `apps/kaipu-record/src/renderer/src/shell/app-root.tsx:31`, `apps/kaipu-record/src/renderer/src/features/recording-ready/use-recording-ready-hand-offs.ts:28-34`, `apps/kaipu-record/src/main/index.ts:449-457`, `apps/kaipu-record/src/main/index.ts:897-901`, `apps/kaipu-record/src/renderer/src/features/screenshots/toast/use-capture-toast-hand-offs.ts:19-22`.
- Card action during a new take reveals the main window (`apps/kaipu-record/src/renderer/src/shell/app-root.tsx:31`) — The main window appears over a take in progress. If it fails: The window may be captured into the take, as the author's own comment at main/index.ts:476-478 warns. Evidence: `apps/kaipu-record/src/main/index.ts:449-457`, `apps/kaipu-record/src/main/index.ts:474-482`, `apps/kaipu-record/src/main/index.ts:897-901`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:150-155`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:166-172`, `apps/kaipu-record/src/renderer/src/features/recording-ready/use-recording-ready-hand-offs.ts:30-33`.
- The ?window=recording-ready entry renders the floating card (`apps/kaipu-record/src/renderer/src/main.tsx:66`) — The card window paints only the card. If it fails: A render error goes to installCrashForwarder and the window stays blank. Evidence: `apps/kaipu-record/src/renderer/src/main.tsx:60-71`.

</details>

<details><summary>What the reviewer checked</summary>

**Batch 1 of 2.** Part 1 adds the floating "Your video is ready" window: the main-process window, its IPC contract, the preload bridge, the card renderer and the hand-off hook, plus tests and the sidebar entry. The window logic is consistent with its tests and the repo's preload and shared-types rules. Two defects need fixing before merge: an action on a card left up during a later take un-hides the main window into the recording, and a failed or crashed card load is silent, so the in-app fallback never shows. A dangling doc reference and a test name that claims an unasserted focus behaviour are minor. I did not build or run anything; the findings come from reading the code.

**Batch 2 of 2.** Reviewed all 13 files of part 2 (the page, the app root, main.tsx, the two test files, the test setup, two stylesheets, the backlog doc and index row, and the en/es message files). I also read the siblings they call: the card, both hooks, the window manager, the contract, the preload bridge, main/index.ts, the capture-toast hand-off, probe-source and the path helpers. The strongest finding is a `fix`: a card action during a new take reveals the main window over the recording, because the card is never closed when a take starts. The rest are `consider` or `question`. The en/es files were read only around the changed hunk; I found nothing in them to report. Nothing was built or run.

</details>

<details><summary>Coverage by batch</summary>

| Batch | Files | Lines | Highest risk | Status | Turns | Cost (estimate) |
| --- | --- | --- | --- | --- | --- | --- |
| Batch 1 of 2 | 15 | 998 | 8 | reviewed | 23 | $0.23 |
| Batch 2 of 2 | 13 | 297 | 4 | reviewed | 37 | $0.25 |

</details>

<sub>Answer a finding in its thread: `Verdict: correct` or `Verdict: wrong`, and why.</sub>

<sub>Claude Haiku 5.5 via Claude Code 2.1.304 · effort high · review · 2 batches · 38 in / 91k out / 2.3M cache read / 334k cache write · Claude subscription: API-equivalent estimate, not a bill · $0.48</sub>

<!-- wachi:review -->

<!-- wachiman sha=b2705a9ce2593b29ae50235312a4226955bbbb36 -->

<!-- wachi:state eyJmb3JtYXQiOiJ3YWNoaW1hbi5yZXZpZXctc3RhdGUvMSIsImVuZ2luZSI6IjEuMjIuMCIsImhlYWQiOiJiMjcwNWE5Y2UyNTkzYjI5YWU1MDIzNTMxMmE0MjI2OTU1YmJiYjM2IiwiYXR0ZW1wdCI6ImFiNjhmZDgyLTBiNjctNDI2MS1iZTc1LWU4Mzc3MDA0MjdhMyIsInN0YXR1cyI6ImNvbXBsZXRlIiwicmVhc29uIjpudWxsLCJmaW5kaW5ncyI6eyJ0b3RhbCI6NywiYnlfc2V2ZXJpdHkiOnsiYmxvY2tlciI6MCwiZml4IjozLCJjb25zaWRlciI6NCwiaW5mbyI6MH0sImJ5X3BsYWNlbWVudCI6eyJpbmxpbmUiOjcsImJvZHkiOjAsIm91dHNpZGVfZGlmZiI6MH0sInVudGhyZWFkZWRfYmxvY2tpbmciOjB9fQ -->

<!-- wachi:attempt id=ab68fd82-0b67-4261-be75-e837700427a3 -->
