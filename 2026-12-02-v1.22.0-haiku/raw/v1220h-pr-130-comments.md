# kaipu-bench-wachi-v3#130 [replay r2] feat(desktop): float "Your video is ready" outside the app window - bot inline comments

## apps/kaipu-record/src/main/recording/recording-ready-window.ts:134 · github-actions[bot] · 2026-12-02T06:44:49Z

| 👮 **Wachiman** | A card window that never paints still reports success, so the in-app fallback never runs |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

`show()` answers true as soon as the BrowserWindow exists (lines 143-146). Nothing after that checks that the card came up: `load` is fire-and-forget (`void browserWindow.loadFile(...)` / `void browserWindow.loadURL(...)`, lines 258-268), so a rejected load is an unhandled rejection; there is no `did-fail-load` or `render-process-gone` handling; and `present()` returns silently until `card-ready` arrives (line 221). If the card page fails to load, or its preload fails (the 'window.electronAPI is undefined' failure CLAUDE.md describes), the window stays hidden, `show` has already returned true, and `use-floating-ready-card.ts:26-28` never falls back to the in-app card. The prompt disappears with no visible state. The same happens when the card renderer dies after it reported ready: `rendererReady` stays true (no handler resets it), and later `show()` calls keep returning true. The comment at `use-floating-ready-card.ts:11-14` promises the card is 'never shown twice and never lost'; this path breaks it. Suggest: make the window report a failed load or a gone renderer back to main, and have `show` answer only after the card-ready handshake (or a timeout), so the page shows its in-app card in those cases.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/recording-ready/use-floating-ready-card.ts:18 · github-actions[bot] · 2026-12-02T06:44:49Z

| 👮 **Wachiman** | Does Back from Prepare float the card again after the user already picked? |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | ❓ question |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

`asked` is a ref inside the page's hook, so a remount resets it. `fromRecording` stays on the detail page's history entry (set at `app-root.tsx:75`, read at `library-detail-page.tsx:101` and used in `showCard` at line 131). Pick → Prepare → Back is a route change that remounts the detail page, so the hook asks main again and the card floats over the desktop a second time, after the user already chose a destination. The in-app card had the same reset (`cardDismissedFor` is `useState`, `library-detail-page.tsx:129`), so the behaviour is not new in kind, but the floating window now appears outside the app. Is re-showing on Back intended?

<!-- wachi:finding -->

## apps/kaipu-record/src/main/recording/recording-ready-window.ts:177 · github-actions[bot] · 2026-12-02T06:44:49Z

| 👮 **Wachiman** | The 16 px transparent margin around the card takes mouse clicks from the desktop beneath |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The window is `READY_WINDOW_WIDTH` (452) wide and card-height plus 32 tall, and `transparent: true` (line 185). Its transparent margin sits over the top-right of the desktop, and nothing calls `setIgnoreMouseEvents` (grep the file: none), so Electron delivers mouse events in those transparent pixels to this window, not to the app beneath. A 16 px invisible strip of the user's desktop would stop responding to clicks while the card is up. I did not run this on a device; the claim rests on Electron's `setIgnoreMouseEvents` contract. Either ignore mouse events on the margin or state the trade-off in the backlog doc.

<!-- wachi:finding -->

## apps/kaipu-record/src/shared/types/ipc.ts:530 · github-actions[bot] · 2026-12-02T06:44:49Z

| 👮 **Wachiman** | \`recordingReadyShow\` comment says it resolves true when the window is up; it resolves true before the card paints |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The comment says 'resolves true when the floating window is up'. The handler resolves true as soon as the window exists (`recording-ready-window.ts:134-146`), and the class doc there says it 'paints once its renderer reports ready' (lines 129-133). Reword the comment to match the code, or change the code (see the separate finding on `show()`).

<!-- wachi:finding -->

## apps/kaipu-record/src/main/recording/recording-hub.test.ts:290 · github-actions[bot] · 2026-12-02T06:44:49Z

| 👮 **Wachiman** | The new test covers one screen-source take; the reset and area branches are untested |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The test name says 'remembers the display the latest take recorded', but it runs one take on a screen source. It does not cover a later take with no display (a window source), where `lastTakeDisplayId` must reset to null (`recording-hub.ts:666`), nor an area take, where `areaDisplay?.id` wins (`recording-hub.ts:666`). A second start is also never checked, so 'latest' is not tested.

<!-- wachi:finding -->

## apps/kaipu-record/src/main/recording/recording-ready-window.ts:104 · github-actions[bot] · 2026-12-02T06:44:49Z

| 👮 **Wachiman** | \`recording-ready:show\` accepts any sender; the three card handlers below it check the sender |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🔐 security |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The `ipc.handle` for `recording-ready:show` (lines 104-107) does not check `event.sender`, while `ready`, `resize` and `action` (lines 108-126) all do through `isOwnSender`. Any page that has the preload can ask for the card. The app only loads its own pages, so the practical exposure is small, but the asymmetry is unexplained. Either check the sender the same way or say why the main window alone is not the only caller.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx:141 · github-actions[bot] · 2026-12-02T06:44:50Z

| 👮 **Wachiman** | Going Back to the recording page asks for the floating card again |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The floating card's once-per-arrival guard is a ref in the mounted hook (use-floating-ready-card.ts:18, 22), and the card's dismissed state is local page state (library-detail-page.tsx:129). Navigating from this page to Prepare or the editor unmounts it. Browser or router Back remounts it under the same history entry, so location.key and the fromRecording state are unchanged (library-detail-page.tsx:101, 130-134). The page then calls showRecordingReady again (library-detail-page.tsx:141-154), and main shows the card again on the desktop (recording-ready-window.ts:134-147). A card the user already picked from or closed with ✕ therefore reappears outside the app. The in-app card reset the same way before this change, so this is carried over, but it now puts a window on the desktop. The comment at library-detail-page.tsx:124 and the doc at floating-ready-window.md:48-49 both say once per arrival, which this does not match. Question for the author: should a Back return count as a new arrival? If not, the guard has to outlive the mount, for example a store keyed by location.key.

<!-- wachi:finding -->

## apps/documentation/src/content/docs/backlog/floating-ready-window.md:30 · github-actions[bot] · 2026-12-02T06:44:50Z

| 👮 **Wachiman** | Doc says every action shows and focuses the main window, but ✕ and Escape do not |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The doc says every action closes the window and then shows and focuses the main window. The dismiss action does not. handOffFor returns null for dismiss (recording-ready-window.ts:103), and act() only calls openInMain when a hand-off exists (recording-ready-window.ts:166-172). So ✕ and Escape close the card without bringing the app forward. The doc should name only the chips, More places, Edit first and Open as the actions that bring the main window forward.

<!-- wachi:finding -->
