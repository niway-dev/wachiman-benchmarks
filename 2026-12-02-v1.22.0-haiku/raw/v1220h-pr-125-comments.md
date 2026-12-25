# kaipu-bench-wachi-v3#125 [replay] feat(desktop): float "Your video is ready" outside the app window - bot inline comments

## apps/kaipu-record/src/main/index.ts:900 · github-actions[bot] · 2026-12-02T06:43:31Z

| 👮 **Wachiman** | Floating card's Open or chip un-hides the main window during a take |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

`openInMain` calls `showMainWindow()` unconditionally (index.ts:899-901). Nothing closes the card when a take starts: `recordingStart` in recording-hub.ts:647-649 and the hub wiring at index.ts:842-846 never touch `recordingReady`, and the card has no timer. So a card left up can still be on screen when the next recording starts. Pressing Open or a chip then shows and focuses the main window mid-take, and the desktop capture records it. `triggerStartRecording` (index.ts:475-478) refuses exactly this case for the same reason ("it would get burned into the video"), so this path skips a guard its sibling takes. Fix: skip `showMainWindow()` in `openInMain` while `hub?.isActive()` (or close the card when a take starts). The reachability depends on the user leaving the card up across a start, which the code allows.

<!-- wachi:finding -->

## apps/kaipu-record/src/main/recording/recording-ready-window.ts:265 · github-actions[bot] · 2026-12-02T06:43:31Z

| 👮 **Wachiman** | A failed card load is silent: show() still reports success, so the in-app card never appears |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

`load` discards the promise from `browserWindow.loadFile` (`void`, line 265). If the load fails, or the card renderer dies, `rendererReady` stays false (it is only set by the card's `card-ready` IPC, lines 108-112), and `show()` still returns true at line 146. The page's hook (use-floating-ready-card.ts:26-28) falls back to the in-app card only on `false` or a rejected call, so no card appears and nothing reports the failure. The same applies after a renderer crash: nothing handles `render-process-gone` on this window, so later `present()` calls send to a dead renderer and `showInactive()` shows an empty transparent panel. Fix: have the load failure make `show()` return false (drop `this.window` so the next call recreates it), and handle `render-process-gone` by dropping the window too. This is the "never lost" guarantee the hook's doc comment promises.

<!-- wachi:finding -->

## apps/kaipu-record/src/main/recording/recording-ready-window.ts:181 · github-actions[bot] · 2026-12-02T06:43:31Z

| 👮 **Wachiman** | Comment cites a hub page that does not exist in the docs |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The comment points to the hub page `desktop/floating-windows-over-full-screen`. A filename search of apps/documentation/src/content/docs for `floating-windows-over-full-screen` finds nothing, so the reference is dangling. Point it at the page that holds this decision, or inline the reason.

<!-- wachi:finding -->

## apps/kaipu-record/src/main/recording/recording-ready-window.test.ts:115 · github-actions[bot] · 2026-12-02T06:43:31Z

| 👮 **Wachiman** | Test name claims a focus behaviour that its assertions do not check |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The test is named "creates a frameless, transparent, always-on-top panel that never takes focus by itself", but its assertions (lines 119-132) cover `type`, `frame`, `transparent`, `alwaysOnTop`, `skipTaskbar`, the always-on-top level, content protection, and that `showInactive` is not called. Nothing asserts `focusable` or the inactive show after a card is ready, and the implementation sets `focusable: true` (line 197). Either rename the test or assert the focus contract it names.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/shell/app-root.tsx:31 · github-actions[bot] · 2026-12-02T06:43:31Z

| 👮 **Wachiman** | A card action during a new take shows the main window over the recording |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The floating card is never closed when a new take starts. `close()` is reached only from an action or `destroy()` (apps/kaipu-record/src/main/recording/recording-ready-window.ts:150-155, 160, 169), so a card from an earlier take stays on screen into the next one. Pressing one of its chips, Open or Edit first during that take runs `openInMain`, which calls `showMainWindow()` with no check for an active take (apps/kaipu-record/src/main/index.ts:899-901, 449-457). That un-hides the window the recorder hid for this take. The code's own comment at apps/kaipu-record/src/main/index.ts:475-478 says this must not happen because the window would be burned into the video. Fix: close the card when a take starts, so a stale card cannot be pressed mid-take, or skip the reveal in `openInMain` while the hub is active.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx:134 · github-actions[bot] · 2026-12-02T06:43:31Z

| 👮 **Wachiman** | Going Back to the recording's page floats the card again |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | ❓ question |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The page's `cardDismissedFor` state and the hook's `asked` ref are both per mount (apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx:129; apps/kaipu-record/src/renderer/src/features/recording-ready/use-floating-ready-card.ts:18). Pressing a chip, Open or ✕ leaves `fromRecording` in that history entry (apps/kaipu-record/src/renderer/src/shell/app-root.tsx:75; read at library-detail-page.tsx:101). Back therefore remounts the page, asks main again, and the card reappears on the desktop. The in-app card had the same reset before this change, but it appeared inside the app and the floating one does not. Should a revisit of the same history entry count as a new arrival? If not, the page has to remember the key it already asked for across remounts.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx:140 · github-actions[bot] · 2026-12-02T06:43:31Z

| 👮 **Wachiman** | The card waits on the file read with no timeout |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥⬜⬜ Low |
| **Track record** | no record yet · seed |

Both the floating ask and the in-app fallback wait for `probeSettled` (library-detail-page.tsx:140, 155). `probeSource` catches its errors and returns null (apps/kaipu-record/src/renderer/src/features/video-editor/export/probe-source.ts:42-43), so a failed read does settle. I found no timeout around the read itself (probe-source.ts:28-45). If the read never settles, neither card appears and nothing says so. Before this change the card did not depend on the read.

<!-- wachi:finding -->
