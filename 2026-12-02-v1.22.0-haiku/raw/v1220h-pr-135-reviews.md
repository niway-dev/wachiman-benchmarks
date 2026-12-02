# kaipu-bench-wachi-v3#135 [replay r3] feat(desktop): float "Your video is ready" outside the app window - bot reviews

## github-actions[bot] · COMMENTED · 2026-12-02T06:45:20Z · commit b2705a9

👮 **Wachiman** · 🟠 **2 to fix in this PR** · 5 questions for you · 7 to consider · whole PR at `b2705a9`

| At a glance | |
| --- | --- |
| **Findings** | 🔴 0 blockers · 🟠 2 to fix · 🟡 7 to consider · ⚪ 0 for your information (9) · 5 Should · 4 Could |
| **Risk** | High: top fact `public-contract` at `index.ts:244`, see Risk facts |
| **Needs a person** | 3 trade-offs, in `recording-ready-window.ts:197`, `library-detail-page.tsx:141` and `library-detail-page.tsx:141` |
| **Coverage** | 28 of 28 files reviewed, whole pull request |
| **Read first** | `index.ts`, `recording-ready.ts`, `electron-api.ts`, `ipc.ts`, `recording-ready-window.ts` |

### To fix (2)

| | Where | Finding |
| --- | --- | --- |
| 🟠 Fix · Should · 🐛 bug | [`recording-ready-window.ts:134`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/main/recording/recording-ready-window.ts#L134) | A card that never paints still answers true, so the page never falls back and the card is lost for the session |
| 🟠 Fix · Could · ❓ question | [`main.tsx:66`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/renderer/src/main.tsx#L66) | Does a file dropped on the card window navigate it away? |

### To consider (7)

| | Where | Finding |
| --- | --- | --- |
| 🟡 Consider · Could · 📝 docs | [`recording-ready-window.ts:181`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/main/recording/recording-ready-window.ts#L181) | Cited desktop doc does not exist |
| 🟡 Consider · Should · 📝 docs | [`post-recording-card.tsx:45`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/renderer/src/features/status-cards/post-recording-card.tsx#L45) | Doc says the card stays until the page is left; the floating card does not close that way |
| 🟡 Consider · Should · 🧪 tests | [`recording-ready-window.test.ts:247`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/main/recording/recording-ready-window.test.ts#L247) | Test named 'ignores Edit first' asserts that the press closes the card |
| 🟡 Consider · Could · ❓ question | [`use-floating-ready-card.ts:18`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/renderer/src/features/recording-ready/use-floating-ready-card.ts#L18) | Is it intended that a Back to the recording's detail page floats the card again? |
| 🟡 Consider · Should · 📝 docs | [`ipc.ts:530`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/shared/types/ipc.ts#L530) | Channel comment says the answer is true when the window is 'up' |
| 🟡 Consider · Could · 🐛 bug | [`library-detail-page.tsx:141`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx#L141) | Going Back to a recording re-asks for the floating card |
| 🟡 Consider · Should · 📝 docs | [`floating-ready-window.md:30`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/documentation/src/content/docs/backlog/floating-ready-window.md#L30) | The doc says every action shows the main window, but ✕ and Escape do not |

### Questions for you (5)

- [`recording-ready-window.ts:197`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/main/recording/recording-ready-window.ts#L197) · trade-off — The card window is focusable so Escape works after a click, which breaks the toast's never-takes-focus rule. The author must decide whether keyboard dismissal is worth a focusable always-on-top panel.
- [`library-detail-page.tsx:141`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx#L141) · trade-off — Whether a Back navigation to a recording should re-raise a floating window over other apps is a product decision. The in-app card already re-appeared on Back before this change.
- [`library-detail-page.tsx:141`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx#L141) · trade-off — Whether main's true answer should mean the window exists or that the card painted decides if the page can fall back. Detecting a stalled load needs a timeout, and the choice of timeout is a judgement call.
- [`apps/kaipu-record/src/renderer/src/features/recording-ready/use-floating-ready-card.ts:18`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/renderer/src/features/recording-ready/use-floating-ready-card.ts#L18) · open question — Detail page remounts under the same history entry and asks again: Is it intended that Back to the recording's detail entry floats the card again? The hook comment says a revisit is a new arrival. Files that would answer it: `apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx`, `apps/kaipu-record/src/renderer/src/features/recording-ready/use-floating-ready-card.ts`.
- [`apps/kaipu-record/src/renderer/src/main.tsx:66-71`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/renderer/src/main.tsx#L66) · open question — Card window root rendered from ?window=recording-ready: Does Electron navigate a transparent always-on-top file:// window when a file is dropped on it, with no will-navigate or drop handler in this window? Files that would answer it: `apps/kaipu-record/src/main/index.ts`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts`, `apps/kaipu-record/src/renderer/src/features/library/hooks/use-file-drop.ts`.

### Risk facts

- `public-contract` · [`index.ts:244`](https://github.com/niway-dev/kaipu-bench-wachi-v3/blob/b2705a9ce2593b29ae50235312a4226955bbbb36/apps/kaipu-record/src/preload/index.ts#L244) — Adds showRecordingReady and recordingReadyCard to the bridge every window with this preload receives. Main's recording-ready:show handler does not check the sender and only validates the payload shape.
- `electron-api.ts` — a contract more than one side imports
- `ipc.ts` — a contract more than one side imports
- `recording-ready.ts` — a contract more than one side imports

<details><summary>What the change connects to (11 closed, 2 open)</summary>

Questions the reviewer answered about what this change does to the running product. The engine checked that the cited lines exist, not that the answers are true.

**Open: the reviewer could not close these**

- Detail page remounts under the same history entry and asks again (`apps/kaipu-record/src/renderer/src/features/recording-ready/use-floating-ready-card.ts:18`) — Is it intended that Back to the recording's detail entry floats the card again? The hook comment says a revisit is a new arrival. Files that would answer it: `apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx`, `apps/kaipu-record/src/renderer/src/features/recording-ready/use-floating-ready-card.ts`.
- Card window root rendered from ?window=recording-ready (`apps/kaipu-record/src/renderer/src/main.tsx:66-71`) — Does Electron navigate a transparent always-on-top file:// window when a file is dropped on it, with no will-navigate or drop handler in this window? Files that would answer it: `apps/kaipu-record/src/main/index.ts`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts`, `apps/kaipu-record/src/renderer/src/features/library/hooks/use-file-drop.ts`.

**Closed, with the lines they rest on**

- Arrival on a recording's detail page asks main to float the card (showRecordingReady, then show()) (`apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx:141`) — A frameless, always-on-top panel at the top-right of the recorded display, shown without activating the app. If it fails: show() returns true once the window exists, but nothing paints until the card renderer reports ready. If that never happens, nothing is shown, the page does not fall back, and rendererReady stays fal… Evidence: `apps/kaipu-record/src/main/recording/recording-ready-window.ts:134-147`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:174-216`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:219-226`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:265-267`, `apps/kaipu-record/src/renderer/src/features/recording-ready/use-floating-ready-card.ts:26-28`, `apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx:141-155`, `apps/kaipu-record/src/renderer/src/features/recording-ready/recording-ready-card.tsx:19-27`.
- Card press (chip, Edit first, Open, ✕, Escape) closes the card and hands off to the main window (`apps/kaipu-record/src/main/recording/recording-ready-window.ts:166`) — The main window comes forward on the target route. If it fails: If the main renderer is not ready, the hand-off is queued until appReady and flushed then. A recreated main window takes the same path. Evidence: `apps/kaipu-record/src/main/recording/recording-ready-window.ts:166-172`, `apps/kaipu-record/src/main/index.ts:897-903`, `apps/kaipu-record/src/main/index.ts:145-150`, `apps/kaipu-record/src/main/index.ts:747-753`, `apps/kaipu-record/src/renderer/src/features/recording-ready/use-recording-ready-hand-offs.ts:28-33`.
- Card reports its height, and main resizes the window to fit it (`apps/kaipu-record/src/main/recording/recording-ready-window.ts:113`) — The window height follows the card. The body padding (16px) gives the transparent margin. If it fails: Non-finite or non-positive heights are ignored (line 116). A sender that is not the card's webContents is ignored (line 114). Evidence: `apps/kaipu-record/src/main/recording/recording-ready-window.ts:113-121`, `apps/kaipu-record/src/renderer/src/features/recording-ready/recording-ready-card.tsx:41-53`, `apps/kaipu-record/src/renderer/src/assets/main.css:85-89`, `apps/kaipu-record/src/renderer/src/features/recording-ready/recording-ready-card.module.css:6-10`.
- Card is placed on the display the take recorded (hub lastTakeDisplayId) (`apps/kaipu-record/src/main/index.ts:897-898`) — The card goes to the recorded display; if none is known, to the display under the pointer. If it fails: A take whose source lookup never resolves keeps the start-time value (its area's or countdown's display) or null. A window source has no display, so the card falls back to the pointer's display, whic… Evidence: `apps/kaipu-record/src/main/recording/recording-hub.ts:646-666`, `apps/kaipu-record/src/main/recording/recording-hub.ts:711-713`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:237-244`, `apps/kaipu-record/src/main/index.ts:897-898`.
- New preload bridge: showRecordingReady, recordingReadyCard and onRecordingReadyOpen, exposed to every window that loads this preload (`apps/kaipu-record/src/preload/index.ts:244`) — None directly. If it fails: The show handler does not check the sender (recording-ready-window.ts:104-107). The payload is parsed and a malformed one is refused, but any window loading this preload can open the card. Evidence: `apps/kaipu-record/src/preload/index.ts:233-261`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:104-107`, `apps/kaipu-record/src/shared/types/recording-ready.ts:63-85`.
- Quit disposes the card window (`apps/kaipu-record/src/main/index.ts:1093`) — None. If it fails: destroy() sets disposed, so no window is recreated after quit begins. Evidence: `apps/kaipu-record/src/main/index.ts:1092-1093`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:157-163`.
- Ask main to float the card for a fresh recording, once its file is read (`apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx:141`) — A desktop card replaces the in-app card whenever main answers true. If it fails: A true answer with no paint leaves nothing visible for the session (finding 2). Going Back re-asks and re-shows the card (finding 1). Evidence: `apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx:141-155`, `apps/kaipu-record/src/renderer/src/features/recording-ready/use-floating-ready-card.ts:16-31`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:134-147`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:174-175`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:219-221`, `apps/kaipu-record/src/preload/index.ts:244`.
- Card action (chip, More places, Edit first, Open) hands off to the main window's route (`apps/kaipu-record/src/renderer/src/shell/app-root.tsx:31`) — The main window comes forward on the chosen route: Prepare with the destination, the editor, or the recording page. If it fails: None beyond buffering. The hand-off waits for the main renderer, so it is not dropped while the window is being created. Evidence: `apps/kaipu-record/src/renderer/src/shell/app-root.tsx:29-31`, `apps/kaipu-record/src/renderer/src/features/recording-ready/use-recording-ready-hand-offs.ts:13-22`, `apps/kaipu-record/src/renderer/src/features/recording-ready/use-recording-ready-hand-offs.ts:28-34`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:166-172`, `apps/kaipu-record/src/main/index.ts:145-150`, `apps/kaipu-record/src/main/index.ts:897-903`.
- Escape or ✕ in the floating card (`apps/kaipu-record/src/renderer/src/features/recording-ready/recording-ready-card.tsx:31-38 and :67`) — The card hides, and the main window is not brought forward. If it fails: Escape reaches the card only after the user has clicked into it, since the window never takes focus. Evidence: `apps/kaipu-record/src/renderer/src/features/recording-ready/recording-ready-card.tsx:31-38`, `apps/kaipu-record/src/renderer/src/features/recording-ready/recording-ready-card.tsx:67`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:103-104`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:166-172`.
- Card reports its height so the window fits it (`apps/kaipu-record/src/renderer/src/features/recording-ready/recording-ready-card.tsx:41-53`) — The window height follows the card through readyWindowBounds. If it fails: A height reported before a payload is ignored (recording-ready-window.ts:113-121). Evidence: `apps/kaipu-record/src/renderer/src/features/recording-ready/recording-ready-card.tsx:41-53`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:70-80`, `apps/kaipu-record/src/main/recording/recording-ready-window.ts:113-121`, `apps/kaipu-record/src/renderer/src/assets/main.css:85-93`, `apps/kaipu-record/src/renderer/src/features/recording-ready/recording-ready-card.module.css:6-10`, `apps/kaipu-record/src/renderer/src/features/status-cards/status-card.module.css:15-16`.
- Wait for the file read before asking main (numbers on the card) (`apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx:136-140`) — The card opens with its numbers instead of repainting them. If it fails: A probe error asks with null dimensions, which is the intended fallback. Evidence: `apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx:136-154`, `apps/kaipu-record/src/renderer/src/features/prepare/use-prepare-copy.ts:42-67`.

</details>

<details><summary>What the reviewer checked</summary>

**Batch 1 of 2.** Part 1 of PR #135 adds a floating "Your video is ready" window. The IPC contract, the preload bridge, the main-process window, the hub's display tracking and the renderer hand-offs are in this part. Every new call traces to a real path. The one fix-level issue: show() returns true before the card paints, and the card never reports ready if its page fails to load or the renderer dies. The main page then never falls back to the in-app card, and later shows also paint nothing for the rest of the session. Other findings are docs (a cited desktop page does not exist, a stale "leaves the page" line, an "is up" comment), a test whose name contradicts its assertion, and a question about the card re-floating on Back. No accepted ADR is contradicted: ADR 0029's panel and skipTransformProcessType rules are followed. astro.config.mjs was read only in its sidebar block (lines 95-119); the change is one entry matching its neighbours.

**Batch 2 of 2.** Part 2 wires the floating "Your video is ready" card into the recording page, the app root and main.tsx, and adds tests, CSS, docs and i18n keys. I found no blocker. The hand-off is buffered until the main renderer is ready, the chips and Edit first reuse the in-app paths, and the test expectations and CSS sizes match the code. Four items need attention. (1) Going Back to a recording re-asks main and re-raises the desktop card, because the dedupe ref dies with the remount. (2) A window whose renderer never loads answers true, so the card stays gone for the session with no fallback. (3) A question: a file dropped on the card window may navigate it, since it has no drop or will-navigate guard. (4) The doc says every action shows the main window, which dismiss does not, and says the card never shows twice, which Back breaks. The i18n JSON files were checked at the changed lines only. Tests were not run, since this review is read-only.

</details>

<details><summary>Coverage by batch</summary>

| Batch | Files | Lines | Highest risk | Status | Turns | Cost (estimate) |
| --- | --- | --- | --- | --- | --- | --- |
| Batch 1 of 2 | 15 | 998 | 8 | reviewed | 22 | $0.29 |
| Batch 2 of 2 | 13 | 297 | 4 | reviewed | 36 | $0.24 |

</details>

<sub>Answer a finding in its thread: `Verdict: correct` or `Verdict: wrong`, and why.</sub>

<sub>Claude Haiku 5.5 via Claude Code 2.1.304 · effort high · review · 2 batches · 42 in / 111k out / 2.6M cache read / 372k cache write · Claude subscription: API-equivalent estimate, not a bill · $0.53</sub>

<!-- wachi:review -->

<!-- wachiman sha=b2705a9ce2593b29ae50235312a4226955bbbb36 -->

<!-- wachi:state eyJmb3JtYXQiOiJ3YWNoaW1hbi5yZXZpZXctc3RhdGUvMSIsImVuZ2luZSI6IjEuMjIuMCIsImhlYWQiOiJiMjcwNWE5Y2UyNTkzYjI5YWU1MDIzNTMxMmE0MjI2OTU1YmJiYjM2IiwiYXR0ZW1wdCI6ImIzNjYzNmQ2LTJmZGQtNGRjMy1iYWVkLTUyNTk5YmY5ZjcyOSIsInN0YXR1cyI6ImNvbXBsZXRlIiwicmVhc29uIjpudWxsLCJmaW5kaW5ncyI6eyJ0b3RhbCI6OSwiYnlfc2V2ZXJpdHkiOnsiYmxvY2tlciI6MCwiZml4IjoyLCJjb25zaWRlciI6NywiaW5mbyI6MH0sImJ5X3BsYWNlbWVudCI6eyJpbmxpbmUiOjksImJvZHkiOjAsIm91dHNpZGVfZGlmZiI6MH0sInVudGhyZWFkZWRfYmxvY2tpbmciOjB9fQ -->

<!-- wachi:attempt id=b36636d6-2fdd-4dc3-baed-52599bf9f729 -->
