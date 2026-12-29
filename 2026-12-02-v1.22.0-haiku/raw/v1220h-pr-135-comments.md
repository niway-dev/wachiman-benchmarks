# kaipu-bench-wachi-v3#135 [replay r3] feat(desktop): float "Your video is ready" outside the app window - bot inline comments

## apps/kaipu-record/src/main/recording/recording-ready-window.ts:134 · github-actions[bot] · 2026-12-02T06:45:21Z

| 👮 **Wachiman** | A card that never paints still answers true, so the page never falls back and the card is lost for the session |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

`show()` returns true as soon as the window exists; it paints only after the card renderer sends `recording-ready:card-ready` (`present()`, lines 219-226 gate on `rendererReady`). Three ways that handshake never arrives, and the code has no path for any of them: (1) `loadFile`/`loadURL` rejects. Lines 261-267 discard the promise with `void`, so nothing is logged or retried. (2) The card page throws before `ready()` runs, for example if `window.electronAPI` is missing, because `RecordingReadyCard`'s default parameter reads it at render (recording-ready-card.tsx:19). (3) The card renderer crashes. Nothing handles `render-process-gone` for this window. In every case the main page's `useFloatingReadyCard` receives `true` (use-floating-ready-card.ts:26-28), so the in-app card is never shown. `rendererReady` stays false (reset at line 176), so every later `show()` also returns true and paints nothing. The card is silently lost for the rest of the session, and nothing in the UI says so. The recording itself is kept. The IPC doc (`ipc.ts:530`) and the `showRecordingReady` doc (electron-api.ts:451-454) describe the answer as a window that is up, not one that is created. The tests in recording-ready-window.test.ts never cover a card that does not report ready. Direction for the fix: answer the invoke only after the card reports ready, or after a timeout, with false on timeout or load failure, and destroy the window on a load rejection so the next show recreates it.

<!-- wachi:finding -->

## apps/kaipu-record/src/main/recording/recording-ready-window.ts:181 · github-actions[bot] · 2026-12-02T06:45:21Z

| 👮 **Wachiman** | Cited desktop doc does not exist |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The comment points to 'hub page desktop/floating-windows-over-full-screen'. A glob for that name under apps/documentation found no file. The same reference is in capture-toast-window.ts:281, which is outside this part. Either add the page or point the comment at the ADR that governs the behaviour (ADR 0029 covers it).

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/status-cards/post-recording-card.tsx:45 · github-actions[bot] · 2026-12-02T06:45:21Z

| 👮 **Wachiman** | Doc says the card stays until the page is left; the floating card does not close that way |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The doc says the card 'stays until the user picks something, closes it or leaves the page'. That is true of the in-app card only. The floating window is a separate BrowserWindow: leaving the recording's page does not close it, and only a chip, Open, Edit first, ✕ or Escape does (recording-ready-window.ts:166-172). The same doc also describes the floating window, so the list of closers is incomplete for it.

<!-- wachi:finding -->

## apps/kaipu-record/src/main/recording/recording-ready-window.test.ts:247 · github-actions[bot] · 2026-12-02T06:45:21Z

| 👮 **Wachiman** | Test named 'ignores Edit first' asserts that the press closes the card |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The test at line 247 is titled 'ignores Edit first when the card did not offer it'. Its assertions at lines 256-258 expect `hide` to be called once after `press({ kind: 'edit' })`. So the press does close the card, and only the hand-off is skipped. The behaviour is reasonable, but the name claims something else. Rename the test to say the card closes and nothing opens, or assert the intended behaviour. The file also has no case for a card that never reports ready, which is the gap in the finding above.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/recording-ready/use-floating-ready-card.ts:18 · github-actions[bot] · 2026-12-02T06:45:21Z

| 👮 **Wachiman** | Is it intended that a Back to the recording's detail page floats the card again? |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | ❓ question |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

`asked` is a ref, so it resets when the detail page remounts. The request key is `location.key`, and `fromRecording` is history state, so Back to the recording's entry sends the same key and asks again. The card then floats over the desktop even if the user already picked a chip, opened the recording or closed the card. The in-app card behaves the same way (`cardDismissedFor` at library-detail-page.tsx:129 also resets on remount), and the hook's comment says a revisit is a new arrival. If that is the intent, no change is needed. If the floating card should stay quiet after an action, the request needs more state than the history key.

<!-- wachi:finding -->

## apps/kaipu-record/src/shared/types/ipc.ts:530 · github-actions[bot] · 2026-12-02T06:45:21Z

| 👮 **Wachiman** | Channel comment says the answer is true when the window is 'up' |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The comment reads 'resolves true when the floating window is up, false when it could not be created'. The code returns true once the window object exists and the payload is stored (recording-ready-window.ts:134-147). The window is not shown until the card reports ready, so 'up' overstates it. This wording goes with the finding above on the silent failure.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx:141 · github-actions[bot] · 2026-12-02T06:45:21Z

| 👮 **Wachiman** | Going Back to a recording re-asks for the floating card |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The once-per-arrival guard is a ref inside `useFloatingReadyCard` (apps/kaipu-record/src/renderer/src/features/recording-ready/use-floating-ready-card.ts:18). That ref dies with the page's mount. Going Back to the recording's history entry keeps `location.key` and the `fromRecording` state (library-detail-page.tsx:101, :141), so the page remounts and asks main again. Main then replaces the card on the desktop, outside the app. The in-app card had the same reset, since `cardDismissedFor` is a `useState` (library-detail-page.tsx:129), so this matches the old in-app behaviour. But the floating window now appears over other apps. The hook's comment says the key is the history entry so a revisit is a new one (use-floating-ready-card.ts:4), and the doc says the card never shows twice (floating-ready-window.md:51). Neither holds for Back. If Back should not re-raise it, keep the dedupe outside the mount, for example a module-level set of keys.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/main.tsx:66 · github-actions[bot] · 2026-12-02T06:45:21Z

| 👮 **Wachiman** | Does a file dropped on the card window navigate it away? |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟠 Fix |
| **Area** | ❓ question |
| **Confidence** | 🟥⬜⬜ Low |
| **Track record** | no record yet · seed |

The card window's branch (main.tsx:66-71) installs no `drop` or `dragover` handler, and nothing in apps/kaipu-record/src/main guards `will-navigate` for this window. The only drop handler is in the Library hook (apps/kaipu-record/src/renderer/src/features/library/hooks/use-file-drop.ts). The card floats over other apps, so a user dragging a file across the desktop can drop it on the top-right corner. If Electron's default navigation applies, the card page is replaced by the file. Main still holds `rendererReady`, so later payloads go to a page with no listener while the window is shown. Has this been checked in Electron? If the default applies, guard `drop`/`dragover` in this branch or add a `will-navigate` guard in main. The capture toast branch (main.tsx:60-65) has the same shape.

<!-- wachi:finding -->

## apps/documentation/src/content/docs/backlog/floating-ready-window.md:30 · github-actions[bot] · 2026-12-02T06:45:21Z

| 👮 **Wachiman** | The doc says every action shows the main window, but ✕ and Escape do not |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

Line 30 says every action closes the window and then shows and focuses the main window. Dismiss does not hand off: `handOffFor` returns null for dismiss (apps/kaipu-record/src/main/recording/recording-ready-window.ts:103-104 and :170-171), so `openInMain` is not called. Only the chips, More places, Edit first and Open reach the main window. Line 51 also says the card never shows twice, which the Back re-ask in library-detail-page.tsx:141 contradicts. Reword line 30 to list ✕ and Escape as close-only, and qualify line 51.

<!-- wachi:finding -->
