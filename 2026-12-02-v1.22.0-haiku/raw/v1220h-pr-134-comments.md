# kaipu-bench-wachi-v3#134 [replay r3] feat(desktop): recording detail — title on top, destinations strip, copies from this original - bot inline comments

## apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx:142 · github-actions[bot] · 2026-12-02T06:45:14Z

| 👮 **Wachiman** | The recording's file is now probed on every page open, not only when the banner or card needs it |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | ⚡ perf |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The old line gated the read on `heavy || showCard` and its comment said why. Now `useSourceProbe(preparable?.id ?? null)` runs for every local recording, including copies (use-prepare-copy.ts:42-63). Each mount re-reads the file: mediabunny opens it and samples 120 packets (probe-source.ts:20-38). Nothing caches the result across visits, because the state is per mount. The numbers are now needed for the dimensions line, the destination cards and the copy rows, so the read is probably the intended cost. The removed comment was the only place that recorded it, so consider keeping a note or caching by assetId.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/prepare/components/destinations-panel.tsx:91 · github-actions[bot] · 2026-12-02T06:45:14Z

| 👮 **Wachiman** | When the file cannot be read, the destination cards show "…" forever with no message |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

`probeSource` returns null on any read error (probe-source.ts:42-45). `useSourceProbe` turns that into status 'error' with probe null (use-prepare-copy.ts:55-57). The page passes probe null, so `estimate` returns null for every card except Archive (destinations-panel.tsx:43), and each card shows "…" (line 91). Nothing tells the user the file is unreadable and nothing retries. The Prepare page handles the same case by saying so: "An unreadable file has nothing to prepare: say so and go back to the recording" (prepare-page.tsx:91). The panel is the only place on the master page that shows this state.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/prepare/components/master-copies-panel.tsx:171 · github-actions[bot] · 2026-12-02T06:45:14Z

| 👮 **Wachiman** | Dragging a copy from this panel does not mark it seen, unlike the ready card's drag |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The ready card's drag calls `markCopySeen(recording.assetId)` before `startFileDrag` (export-status-cards.tsx:233-235). This panel's drag skips that step. The copy stays unseen in the ready-copies store (ready-copies.ts:55-58) until its own page is opened (sidebar.tsx:95) or the Library list is opened (sidebar.tsx:96). So after the user drags a copy out from its master's page, the unseen "copy ready" count can still show until they open that copy or the Library list. Calling `markCopySeen(copy.assetId)` before `startFileDrag` would match the sibling.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.tsx:137 · github-actions[bot] · 2026-12-02T06:45:14Z

| 👮 **Wachiman** | The saved notice comes back on Back, because it is keyed to location.key and is local state |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

`showSavedNotice` is `Boolean(fromRecording) && noticeDismissedFor !== location.key` (line 137). The dismissal is `useState`, so it is lost when the component unmounts. Going back to the recording from the Library list remounts the page. The history entry keeps `location.state.fromRecording` (line 101) and the same `location.key`. So after ✕, leaving the page and pressing Back shows "Saved to your Library" again (line 394). The comment says "once per arrival". The existing post-recording card has the same behaviour (lines 128-133), so this may be deliberate. Otherwise a dismissal held in a ref or sessionStorage keyed by location.key would stop it.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.test.tsx:269 · github-actions[bot] · 2026-12-02T06:45:14Z

| 👮 **Wachiman** | Test name says each card is checked; it checks three of six |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

'each destination card shows the size of its copy' asserts only Archive copy (light), YouTube (upload) and GitHub · Jira · Linear (light). The Reels · TikTok · Shorts and LinkedIn · Feeds cards (send-more, so upload tone) and the Slack · Discord · Email card (keep-light, so light tone) are never checked, so their tone mapping is not pinned. Either check all six in a loop or rename the test to what it covers.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.test.tsx:284 · github-actions[bot] · 2026-12-02T06:45:14Z

| 👮 **Wachiman** | No test for the probe failing; the cards then stay at '…' with no message |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The test only covers the success path (waits for the '…' placeholder to disappear). destinations-panel.tsx:41-43 returns null when there is no probe and line 91 shows '…' for it. A probe that resolves unusable or rejects leaves every card at '…' and drops the resolution line (use-prepare-copy.ts:55-57, and no .catch on the probeSource promise at :51-59). Nothing in this file pins what the user sees in that case.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/library-detail/library-detail-page.test.tsx:868 · github-actions[bot] · 2026-12-02T06:45:14Z

| 👮 **Wachiman** | 'until ✕' is only tested inside one mount; a remount may bring the notice back |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🧪 tests |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The notice's dismissal is component state keyed by location.key (library-detail-page.tsx:136-137, 407). After a Back from Prepare the same history entry, with the same key and state.fromRecording, comes back, and the component remounts with the state reset. The notice would then show again after ✕. The test only checks ✕ within one mount. Confirm how Back restores the entry in this router and add a case for it, or key the dismissal to something that survives a remount.

<!-- wachi:finding -->
