# kaipu-bench-wachi-v3#122 [replay] fix(desktop): turning the camera off and on mid-take keeps the face in its own track - bot inline comments

## apps/kaipu-record/src/renderer/src/features/recording/recorder-store.ts:939 · github-actions[bot] · 2026-12-02T06:45:15Z

| 👮 **Wachiman** | A camera turned on mid-take holds up the audio changes queued behind it for up to ~6 s |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

`turnWebcamOn` is chained on the same serial `queue` as the audio changes: mic on/off (recorder-store.ts:903-905), mic level (:864), volume (:881) and ducking (:884). Its wait can reach about 6 s: `openWebcamWithin` gives the camera `WEBCAM_OPEN_TIMEOUT_MS` (recorder-engine.ts:784-787), then the first-frame race waits another `WEBCAM_OPEN_TIMEOUT_MS` (recorder-engine.ts:803-808). The doc at recorder-engine.ts:163-164 states one timeout, not the sum. While the camera is opening, a mic mute the user made waits behind it, so the mic keeps recording for up to ~6 s with nothing shown. The camera-off path is already synchronous and guarded by `cameraRequest` (recorder-engine.ts:769-778), so the camera-on reopen can run on its own chain and leave the audio queue alone.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/recording/recorder-store.ts:938 · github-actions[bot] · 2026-12-02T06:45:15Z

| 👮 **Wachiman** | Comment says an off waits behind the camera-on; the off path is not queued |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

"On the queue, so an off that follows waits for this camera to open and releases it." The off branch (lines 924-934) calls `handle.turnWebcamOff()` synchronously and is not queued. The code is still correct: `turnWebcamOff` bumps `cameraRequest` (recorder-engine.ts:772), and the in-flight camera-on discards the stream it just opened when it sees the bump (recorder-engine.ts:790-793, 810). Reword the comment so the next reader does not rely on an ordering that does not exist.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/recording/recorder-store.ts:793 · github-actions[bot] · 2026-12-02T06:45:15Z

| 👮 **Wachiman** | 'the engine cannot reopen it' is stale |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The forwarder's `webcamEnded` doc says the engine cannot reopen the camera. `turnWebcamOn` now reopens a relay-fed webcam (recorder-engine.ts:166), and this same forwarder calls it (recorder-store.ts:939-940). The statement only holds for a take without a relay.

<!-- wachi:finding -->

## apps/kaipu-record/src/main/recording/recording-hub.test.ts:2065 · github-actions[bot] · 2026-12-02T06:45:15Z

| 👮 **Wachiman** | Test named 'aborted or the hub reset' only exercises the abort |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The test "a bubble parked when the take is aborted or the hub reset is destroyed too" only calls `recordingAbort`. The `forceReset` path (recording-hub.ts:1022, `releaseParkedBubble()`) has no test, so a regression there would pass. Split it, or drop "or the hub reset" from the name and add a forceReset case.

<!-- wachi:finding -->

## apps/kaipu-record/src/main/recording/bubble-protection.ts:46 · github-actions[bot] · 2026-12-02T06:45:15Z

| 👮 **Wachiman** | 'the file goes on through the gap' holds only when the take has a relay |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

`recordsWebcam()` is documented as meaning that a camera turned off parks the bubble and the file goes on through the gap. Without a relay (`createWebcamRelay()` returns null, recorder-engine.ts:658), `turnWebcamOff` returns false (recorder-engine.ts:770) and `endWebcam` ends the file, although the hub has already parked the window. Say "where the take has a relay", or drop the clause.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/recording/recorder-store.test.ts:1646 · github-actions[bot] · 2026-12-02T06:45:15Z

| 👮 **Wachiman** | No test for turn-on, turn-off, turn-on while the first reopen is still opening; the code closes the gap while the camera is off |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The block covers an off that comes after a reopen has opened (1646-1661), not this sequence. Trace: off at t1; on #1 is queued and awaits its open in the engine (recorder-engine.ts:779-788); off again (sync, recorder-store.ts:928-930); on #2 sets webcamOn = true and queues behind #1 (recorder-store.ts:935-937). Engine #1 sees its request superseded and returns "ok" (recorder-engine.ts:790-792). The callback for #1 then checks webcamOn, which #2 has already set, so it calls gaps.close (recorder-store.ts:940-943). The gap closes while the camera is off and #2 has not fed a frame, so the held frame (the face from before the turn-off) is shown in the editor until #2's first frame. Add the sequence as a test. Fix: let the store close the gap only when the call it queued is the one that fed (for example, a counter captured when the call is queued), not on webcamOn.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/recording/recorder-store.test.ts:1602 · github-actions[bot] · 2026-12-02T06:45:15Z

| 👮 **Wachiman** | The 'on the take's own timeline' assertion cannot fail on the timeline it names |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

relayEngine (1569-1574) builds on fakeEngine, whose top-level firstMediaTimestamp is rendererMs 0 (line 90). The webcamHandle firstMediaTimestamp (line 1416, rendererMs 3020.5) is on the webcam handle and is not read as the take's t0. So the take clock starts at performance zero and counts the 3 s countdown: the off 2 s into the take is recorded at about 5000 ms. toBeGreaterThanOrEqual(2000) passes for 5000, so the assertion does not show the gap is in screen ms, which is what the test name and the comment at 1601 claim. Set the engine's top-level firstMediaTimestamp to rendererMs 3000 (as the duration tests further up do) and assert toBeCloseTo(2000, -1) on startMs.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/recording/webcam-relay.test.ts:80 · github-actions[bot] · 2026-12-02T06:45:15Z

| 👮 **Wachiman** | The cut test passes through a swallowed throw; the guard it is named for is never exercised |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

After relay.cut() the first camera's stream is cancelled, so first.push(late) throws inside enqueue, and the try/catch at 80-84 swallows it. The frame never reaches the relay and its close() is never called, so the comment at 79 ('dropped (and closed)') is not asserted. The guard the test name describes is webcam-relay.ts:91-94: a frame already read when the cut happens is closed and not written. That path is never run, so the test would still pass if the guard were deleted. Make the frame in flight before the cut (push, then cut synchronously) and assert late.close was called and that it is not in written.

<!-- wachi:finding -->

## apps/documentation/src/content/docs/architecture/decisions/0032-webcam-is-its-own-track-and-the-bubble-is-excluded-from-capture.mdx:71 · github-actions[bot] · 2026-12-02T06:45:15Z

| 👮 **Wachiman** | Decision 6 states an unverified ScreenCaptureKit mechanism as the reason for reusing the same window |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

Line 71-72: 'Turning it on again shows the same native window, because a running capture leaves out only the windows that were on screen when it started'. No source is cited. The spec's Electron note (section 3.1) says only that windows protected before the stream starts are passed to the capture, which is a different claim. Lines 80-81 then say that a hidden-then-shown window staying excluded is unverified. The 'because' reads as settled when it is the premise under test. Mark the mechanism as the assumption being checked by spike rows 4 and 5.

<!-- wachi:finding -->

## apps/kaipu-record/src/shared/webcam-track.ts:150 · github-actions[bot] · 2026-12-02T06:45:15Z

| 👮 **Wachiman** | Gaps past the 1000th are dropped without a trace, so the editor shows the held face for those off periods |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The cap at line 150 stops keeping gaps once 1000 are stored, and the renderer's WebcamGapLog has no cap (webcam-gaps.ts:20-23). In a take with more than 1000 camera-off periods the sidecar keeps the first 1000, and the editor shows the frozen frame for the rest, where the user had turned the camera off. The cap bounds renderer input, so removing it needs a decision, and the sanitizer's comment ('far more than anyone toggles') records the intent. Decide whether to keep the earliest, keep the latest, or log the drop.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/recording/recorder-engine.test.tsx:1673 · github-actions[bot] · 2026-12-02T06:45:15Z

| 👮 **Wachiman** | 'at the camera's rate' is not tested: the fixture camera runs at the default rate |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

beforeEach sets the webcam's getSettings frameRate to 30 (line 1619), which equals WEBCAM_FPS. The engine passes getSettings().frameRate ?? WEBCAM_FPS (recorder-engine.ts:709), so the expectation { frameRate: 30 } at line 1683 passes whether the engine reads the camera's rate or hard-codes 30. Use a camera at another rate (for example 15) and expect that rate.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/recording/recorder-engine.test.tsx:1602 · github-actions[bot] · 2026-12-02T06:45:15Z

| 👮 **Wachiman** | The reopen timeout path has no test |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

recorder-engine.ts:802-817 ends the file and answers 'unavailable' when the reopened camera sends no frame within WEBCAM_OPEN_TIMEOUT_MS, and it logs 'opened again but sent no frame'. Every fake in this block enqueues a frame as soon as it is read, so none of the tests reaches that path. Add a case whose processor never enqueues, with fake timers, and assert the result, the source close and onWebcamEnded.

<!-- wachi:finding -->
