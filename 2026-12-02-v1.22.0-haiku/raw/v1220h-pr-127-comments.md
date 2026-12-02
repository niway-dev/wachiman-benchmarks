# kaipu-bench-wachi-v3#127 [replay r2] fix(desktop): turning the camera off and on mid-take keeps the face in its own track - bot inline comments

## apps/kaipu-record/src/renderer/src/features/recording/recorder-store.ts:943 · github-actions[bot] · 2026-12-02T06:48:35Z

| 👮 **Wachiman** | A superseded camera-on request closes the camera-off gap too early |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

`turnWebcamOn` returns "ok" for a request that a later toggle superseded (recorder-engine.ts:792 and :810). The queued callback then closes the open gap if `webcamOn` is true (recorder-store.ts:943). `webcamOn` reflects the latest toggle, not this request. With on, then off, then on in quick succession: request A is still opening the camera when the second off and second on arrive. When A completes it sees `webcamOn === true` and closes the gap, while request B has not delivered a frame yet. The webcam file holds its last frame until B's first frame, and the editor shows that held frame because no hidden segment covers the span, so the face from before the camera-off appears in the export. Fix: have the engine report a superseded request as its own result (or track a request id in the store), and close the gap only for the request that is current, when its first frame has landed.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/recording/recorder-store.ts:939 · github-actions[bot] · 2026-12-02T06:48:35Z

| 👮 **Wachiman** | Camera turn-on shares the audio toggle queue, so a mic mute waits behind a camera open |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The mic toggle, the mic level and the ducking all chain on `queue` (recorder-store.ts:864, 884, 902-903). The camera turn-on is chained on the same `queue` (:939-940). `turnWebcamOn` can spend up to 3 s opening the camera (`openWebcamWithin`, recorder-engine.ts:784-787) and then up to another 3 s waiting for its first frame (:803-808). A mic mute pressed in that window runs only after both. The mic toggle is visible at once (the setting is broadcast), so the UI shows the mic off while the engine keeps it recording. Fix: give the camera request its own chain, so audio toggles never queue behind a camera open.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/recording/recorder-store.ts:1018 · github-actions[bot] · 2026-12-02T06:48:35Z

| 👮 **Wachiman** | A reopen that fails after stop never reaches the post-take notice |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

`stopRecording` reads `webcamReopenFailed()` synchronously, before the engine stops (recorder-store.ts:1017-1018). A camera-on request still opening at that moment can finish after the stop: the engine then answers "unavailable" (recorder-engine.ts:790), and the store sets the flag at :951, after the read. `webcamUnavailable` stays false, so the notice at :1069 is never shown, and the gap has already been closed at the stop. The trigger is narrow (stop inside the camera's reopen window, and the reopen failing), but the user then gets no sign that the face is missing from the tail. Fix: settle the pending camera request before reading the flags. The forwarder can expose a settle promise, bounded by the engine's own 6 s.

<!-- wachi:finding -->

## apps/kaipu-record/src/main/recording/camera-bubble-window.ts:42 · github-actions[bot] · 2026-12-02T06:48:35Z

| 👮 **Wachiman** | Comment states the running capture 'already leaves out' a re-shown window; ADR 0032 calls that unverified |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The comment says turning the camera on again shows the same window, 'which the running capture already leaves out', as a fact. ADR 0032 section 6 (apps/documentation/src/content/docs/architecture/decisions/0032-webcam-is-its-own-track-and-the-bubble-is-excluded-from-capture.mdx:79-81) says: 'Unverified: that a hidden-then-shown window stays excluded by the running stream.' The hub comment at recording-hub.ts:311-313 makes the same claim. Reword both to state the expectation and point at the ADR's open item.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/recording/recorder-store.ts:938 · github-actions[bot] · 2026-12-02T06:48:35Z

| 👮 **Wachiman** | Comment says an off that follows waits behind the camera open; the off is not queued |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The comment says the queue makes an off that follows wait for this camera to open and release it. The off does not go through the queue: `handle.turnWebcamOff()` runs synchronously in the settings callback (recorder-store.ts:928). What releases a late camera is the engine's `cameraRequest` counter (recorder-engine.ts:772, :790, :810). Correct the comment so nobody relies on the queue for ordering the off.

<!-- wachi:finding -->

## apps/kaipu-record/src/main/recording/recording-hub.test.ts:2065 · github-actions[bot] · 2026-12-02T06:48:35Z

| 👮 **Wachiman** | Test named for a hub reset only exercises an abort |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The test is titled 'a bubble parked when the take is aborted or the hub reset is destroyed too', but it only runs `recordingAbort`. `forceReset` also calls `releaseParkedBubble()` (recording-hub.ts:1022), and no test in this describe covers that path. Rename the test, or add the reset case.

<!-- wachi:finding -->

## apps/documentation/src/content/docs/architecture/decisions/0032-webcam-is-its-own-track-and-the-bubble-is-excluded-from-capture.mdx:77 · github-actions[bot] · 2026-12-02T06:48:35Z

| 👮 **Wachiman** | A failed reopen leaves the parked bubble hidden, so the face is in neither file |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

ADR 0032 says a camera that cannot be opened again falls back as before (the bubble is unprotected, and the post-take notice says the face went into the screen). The code does not show the bubble again. Turning the camera off mid-take parks the window: it is hidden and kept (apps/kaipu-record/src/main/recording/camera-bubble-window.ts:262-266). When the webcam then ends, main's recordingWebcamEnded handler only calls applyProtection() (apps/kaipu-record/src/main/recording/recording-hub.ts:456-460; camera-bubble-window.ts:146-152), which changes protection and never shows the window. show() runs on a camera toggle from off to on (recording-hub.ts:299-305), and the camera is still on in this path, so that toggle does not happen. The other show() calls are for an anchored bubble at take end (recording-hub.ts:854) and the capture restore (recording-hub.ts:924). So the window stays hidden for the rest of the take. After the take, releaseParkedBubble (recording-hub.ts:333-335) destroys it only when the camera is off, so it stays hidden with the camera on. The face is then in neither file, while the user is told it was recorded in the screen instead (packages/i18n/messages/en.json:319, shown at apps/kaipu-record/src/renderer/src/features/recording/recorder-store.ts:1069-1070). Fix: when the webcam ends while the bubble is parked, bring the bubble back on screen before the take goes on. Whether that is the same window (unverified in a running capture) or a new one (recording-hub.ts:301-303 uses a new one for this case) is the author's call.

<!-- wachi:finding -->

## apps/documentation/src/content/docs/architecture/decisions/0032-webcam-is-its-own-track-and-the-bubble-is-excluded-from-capture.mdx:71 · github-actions[bot] · 2026-12-02T06:48:35Z

| 👮 **Wachiman** | The reason for keeping the same window is stated as fact, but the ADR later calls it unverified |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

Line 71-72 give 'because a running capture leaves out only the windows that were on screen when it started' as the reason to show the same window again. Lines 80-81 say 'Unverified: that a hidden-then-shown window stays excluded by the running stream', and the spec (section 7, item 7) says the same. Write the reason as the owner's hypothesis, or as an open question, so the reason is not read as settled.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/recording/recorder-store.test.ts:1602 · github-actions[bot] · 2026-12-02T06:48:35Z

| 👮 **Wachiman** | The 'in screen ms' check only asserts a lower bound |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

'expect(gaps![0]!.startMs).toBeGreaterThanOrEqual(2000)' (with the comment 'on the take's own timeline, not the wall clock's') also passes if the gap were measured from an earlier origin, such as the countdown's start, which would give about 5000. The test does not pin the take timeline. Assert the start within a few ms of 2000, as the duration check already does with toBeCloseTo.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/recording/webcam-relay.test.ts:79 · github-actions[bot] · 2026-12-02T06:48:35Z

| 👮 **Wachiman** | The 'dropped (and closed)' case is not what the test exercises |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The comment says a frame the old camera still delivers is 'dropped (and closed), not relayed'. After relay.cut() the reader is cancelled, so first.push(late) throws inside enqueue. The try/catch (lines 80-84) swallows that throw. The test never reaches the relay's drop branch (webcam-relay.ts:91-94) and never asserts that late.close was called. Assert what the relay does with a late frame, or reword the comment to match what is checked.

<!-- wachi:finding -->
