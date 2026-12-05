# kaipu-bench-wachi-v3#132 [replay r3] fix(desktop): turning the camera off and on mid-take keeps the face in its own track - bot inline comments

## apps/kaipu-record/src/renderer/src/features/recording/recorder-store.ts:939 · github-actions[bot] · 2026-12-02T06:46:12Z

| 👮 **Wachiman** | A camera-on queued behind another live change reopens the camera after a later camera-off |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

When the camera comes back on mid-take, the forwarder queues `handle.turnWebcamOn()` (recorder-store.ts:939-941). A camera-off is applied at once and is not queued: the off branch calls `handle.turnWebcamOff()` synchronously (recorder-store.ts:928). That call sets `cameraWanted = false` and bumps `cameraRequest` (recorder-engine.ts:771-772). Those guards only cancel an open that is already in flight. A queued on that has not started yet (it waits behind a mic acquisition or reopen, or behind an earlier on) runs after the off, sees `cameraWanted === false` (recorder-engine.ts:781), and opens the camera. The queued callback never re-checks `webcamOn`, so the camera stays on, its light lit and the bubble hidden, until the take ends, and the gap then runs to the end of the take. The same happens with four quick toggles (on, off, on, off) inside one open: the first open is cancelled, and the second on starts after it. Fix: inside the queued callback, return before `handle.turnWebcamOn()` when `!webcamOn`; the gap stays open and `webcamParked` stays true. The comment at recorder-store.ts:938 is also wrong: an off does not wait for the queue. Secondary: when a superseded open returns "ok" (recorder-engine.ts:790-792), the store closes the gap at recorder-store.ts:943 while the camera is still off, if a later on is queued.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/recording/recorder-store.ts:941 · github-actions[bot] · 2026-12-02T06:46:12Z

| 👮 **Wachiman** | Camera-on holds the shared live-change queue for up to about six seconds |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | ⚡ perf |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

`turnWebcamOn` opens the camera with a 3 s bound (recorder-engine.ts:784-787), then waits up to another 3 s for its first frame (recorder-engine.ts:803-808). The two waits are sequential, so the whole wait is up to 6 s, not 3 s. Every live change on the same queue waits behind it: mic on/off, mic level, noise suppression, system volume and ducking (recorder-store.ts:864-885, 902, 939). A mic toggle pressed just after the camera can take effect up to six seconds late, and nothing tells the user. Consider one overall deadline for the camera-on step, or letting the audio toggles bypass it.

<!-- wachi:finding -->

## apps/kaipu-record/src/main/recording/recording-hub.test.ts:2065 · github-actions[bot] · 2026-12-02T06:46:12Z

| 👮 **Wachiman** | Test named for the hub reset does not exercise it |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The title says the bubble parked "when the take is aborted or the hub reset is destroyed too", but the body only calls `recordingAbort` (recording-hub.test.ts:2069-2072). `forceReset`'s `releaseParkedBubble()` call (recording-hub.ts:1022) is not covered by any test in this block. Add a `forceReset` step, or rename the test to cover only the abort.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/recording/recorder-engine.ts:709 · github-actions[bot] · 2026-12-02T06:46:12Z

| 👮 **Wachiman** | Confirm mediabunny accepts the third argument to MediaStreamVideoTrackSource |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟠 Fix |
| **Area** | ❓ question |
| **Confidence** | 🟥⬜⬜ Low |
| **Track record** | no record yet · seed |

The webcam source gets a third argument, `{ frameRate }` (recorder-engine.ts:706-709). The other `MediaStreamVideoTrackSource` call (recorder-engine.ts:619-641) passes two. The relay relies on this argument to keep writing frames across a camera-off gap. The `sizeChangeBehavior` option is also new in the config (recorder-engine.ts:704). I could not check mediabunny's signature: the checkout has no node_modules. If the constructor takes two parameters, the typecheck fails. If it silently ignores the third, the webcam file stops during a gap and the held frame is lost. Please confirm against mediabunny's type definitions.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/recording/recorder-store.test.ts:1567 · github-actions[bot] · 2026-12-02T06:46:12Z

| 👮 **Wachiman** | An off that lands while an on is still queued is not tested, and the order it relies on does not hold |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The describe covers an off sent after the engine has already started turnWebcamOn. It does not cover an off that arrives while the on is still waiting in the store's queue. The off path (apps/kaipu-record/src/renderer/src/features/recording/recorder-store.ts:924-934) runs synchronously and is not queued; the on (recorder-store.ts:935-952) runs on `queue`. Sequence: a queued item ahead of the on is still pending (a mic toggle awaits acquireMicrophone, apps/kaipu-record/src/renderer/src/features/recording/recorder-engine.ts:845-871, via recorder-store.ts:902-908); the camera is turned on (queued); then turned off. The off reaches the engine first: turnWebcamOff sets cameraWanted=false (recorder-engine.ts:771) and finds no camera to stop. The queued on then runs turnWebcamOn, which only checks cameraWanted (recorder-engine.ts:781), so it opens the camera and returns "ok". The store has webcamOn=false, so the gap stays open and the camera stays on while the user has it off; its frames are written and the editor hides them to the take's end. The comment at recorder-store.ts:938 ("so an off that follows waits for this camera to open and releases it") does not hold for this order. Fix in the store (route the off through the same queue, or have the engine honour the latest wish) and add a test that holds the queue, sends on then off, and asserts the camera is released and the gap is consistent with the file.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/recording/webcam-relay.test.ts:79 · github-actions[bot] · 2026-12-02T06:46:12Z

| 👮 **Wachiman** | The stale-frame case passes without reaching the guard it names |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

Lines 80-84 wrap `first.push(late)` in try/catch. After `relay.cut()` the reader is cancelled (webcam-relay.ts:66-70), so the fake camera's stream is closed and `enqueue` throws. The frame never reaches the `current !== reader` branch (webcam-relay.ts:91-93), and the test does not check that `late` was closed. The comment "dropped (and closed), not relayed" is not what runs, and the test would pass with the guard removed. Assert the outcome directly: that `late.close` was called, or drive the stale frame through a stream that is not cancelled.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/recording/recorder-store.test.ts:1602 · github-actions[bot] · 2026-12-02T06:46:12Z

| 👮 **Wachiman** | Gap start is asserted as a lower bound, not the off time |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The test is named for gaps "in screen ms" and the camera is turned off 2 s into the take, but line 1602 only checks `startMs >= 2000`. A start of 2999 would pass. Use `toBeCloseTo(2000, -1)`, as the line above does for the length.

<!-- wachi:finding -->

## apps/documentation/src/content/docs/specs/2026-10-30-webcam-track-design.md:90 · github-actions[bot] · 2026-12-02T06:46:12Z

| 👮 **Wachiman** | Sub-second camera-off periods are stretched to 1 s, and the spec does not say so |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

Lines 90-91 say each off period is seeded as a hidden webcam segment. The code also stretches any gap shorter than the minimum segment (1 s) to that length, from its start or back from the take's end, and merges what then overlaps (apps/kaipu-record/src/renderer/src/features/video-editor/webcam/webcam-model.ts:135-158). A 0.2 s off therefore hides the face for 1 s, beyond the camera-off period. The behaviour is tested (apps/kaipu-record/src/renderer/src/features/video-editor/webcam/webcam-model.test.ts:112-121) and commented in code, but the spec and ADR 0032 do not mention it.

<!-- wachi:finding -->

## apps/documentation/src/content/docs/architecture/decisions/0032-webcam-is-its-own-track-and-the-bubble-is-excluded-from-capture.mdx:70 · github-actions[bot] · 2026-12-02T06:46:12Z

| 👮 **Wachiman** | "Holding its last frame" is stated as fact but nothing here tests it |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 📝 docs |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

Line 70 says the webcam file keeps running and holds its last frame through a camera-off period. That relies on mediabunny repeating the last frame at the given frame rate (the comment at apps/kaipu-record/src/renderer/src/features/recording/recorder-engine.ts:706-709 and webcam-relay.ts:9-12). Every engine test mocks mediabunny (apps/kaipu-record/src/renderer/src/features/recording/recorder-engine.test.tsx:24-51), so no test covers this, and the "Unverified" sentence at lines 80-81 does not list it. Add it there, or name the check that will confirm it (for example the webcam-track check script on a real take).

<!-- wachi:finding -->
