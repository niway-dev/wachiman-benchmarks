# Findings no key defect claimed by location

A judge rules on each: real (a defect the key lacks), style or false.

## run-1 / ao-8720-r1

- `backend/internal/session_manager/manager.go:2237` [consider · perf] Resolution loop can still multiply spawn latency by the number of child repos
- `backend/internal/adapters/workspace/gitworktree/auto_default_test.go:143` [consider · tests] TestWorktreeRefsReuseTheRefreshLookup is path-sensitive on macOS

## run-1 / ao-9076-r1

- `backend/internal/adapters/device/local/provider.go:1148` [consider · bug] Hub replacement leaves every device call failing for the whole restart window, including a Boot AO is running
- `backend/internal/adapters/device/local/provider.go:728` [consider · question] Is simctl's lastUsedAt moved only by a boot?
- `backend/internal/adapters/device/local/toolchain_test.go:940` [consider · tests] The Boot and hub-start boot-recording tests only run on macOS

## run-1 / ao-9086-r1

- `backend/internal/devices/service_test.go:1459` [consider · tests] Guard assertion runs with nothing parked, so it cannot fail
- `backend/internal/devices/service.go:306` [consider · bug] Parked devices are powered off even while a user may be using them, and with Developer mode off

## run-1 / kaipu-255

- `apps/documentation/src/content/docs/backlog/bug-main-window-hides-on-blur.md:20` [consider · docs] Doc states the cause as established, but its own measurements don't show it
- `apps/kaipu-record/src/main/recording/recording-hub.test.ts:109` [info · tests] Regression tests assert mock call counts, not the on-screen behaviour

## run-1 / kaipu-269

- `apps/kaipu-record/src/renderer/src/features/video-editor/export/export-worker.ts:146` [consider · bug] Every existing Original export now goes through fast-start 'reserve'
- `apps/kaipu-record/src/renderer/src/features/video-editor/export/use-video-export.ts:125` [consider · bug] sourceInfo is never supplied by the editor page, so fps and audio defaults decide the bitrates
- `apps/kaipu-record/src/renderer/src/features/video-editor/export/compose-output-frame.ts:173` [consider · tests] createFramer, the fps cap and downmixToMono have no tests
- `apps/kaipu-record/src/renderer/src/features/video-editor/export/compose-output-frame.ts:186` [consider · perf] `covers` uses exact float comparison, so Fit with a matching aspect can repaint padding every frame
- `apps/documentation/src/content/docs/backlog/export-presets.md:8` [consider · docs] Doc describes behaviour from the two later PRs as if it exists

## run-1 / kaipu-467

- `apps/kaipu-record/src/renderer/src/features/prepare/use-prepare-copy.ts:119` [consider · bug] Email copies get the generic "export" wording on the progress and ready cards
- `apps/kaipu-record/src/renderer/src/features/library/components/import-drop-zone.tsx:1` [consider · docs] Backlog doc still points to the deleted ImportDropZone
- `apps/kaipu-record/src/renderer/src/pages/export/destination-row.tsx:13` [consider · docs] `sizeText` comment promises "up to", but the page passes the "about" formatter
- `apps/kaipu-record/src/renderer/src/pages/library/library-page.tsx:53` [fix · bug] Library no longer takes file drops; a video dropped on it navigates the window to the file
- `apps/kaipu-record/src/renderer/src/pages/export/export-stage.tsx:307` [consider · bug] GitHub size bar is scaled to the 10 MB limit but labelled "Original"
- `apps/kaipu-record/src/renderer/src/pages/export/video-picker.tsx:12` [consider · bug] Picker lists only masters, but Export accepts any recording
- `apps/kaipu-record/src/renderer/src/shell/sidebar.tsx:122` [consider · cleanup] Library badge leftovers: orphan i18n key and stale names/docs
- `apps/kaipu-record/src/renderer/src/features/library/hooks/use-file-drop.test.tsx:64` [consider · tests] Dropped coverage for 'importing' state of the pick button
- `apps/kaipu-record/src/renderer/src/pages/library/library-page.test.tsx:80` [fix · bug] Dropping a video on the Library now makes Electron navigate the window to the file; the test only checks nothing was imported
- `apps/kaipu-record/src/renderer/src/pages/export/export-page.test.tsx:251` [consider · tests] Test name promises an assertion it does not make
- `apps/kaipu-record/src/renderer/src/pages/export/export-page.test.tsx:424` [consider · tests] The running-export row in Recent exports is untested
- `apps/kaipu-record/src/renderer/src/shell/sidebar.test.tsx:44` [consider · tests] The new "in progress" half of the Export badge has no test
- `apps/kaipu-record/src/renderer/src/shell/sidebar.test.tsx:39` [consider · tests] Test name promises "with and without a video" but only covers /export/asset-1
- `apps/kaipu-record/src/renderer/src/pages/export/export-drop-zone.module.css:10` [consider · question] Is the Library picker really unclipped on the no-video screen?
- `apps/kaipu-record/src/renderer/src/pages/library/library-page.module.css:108` [consider · cleanup] Orphaned comment left after `.importZone` was removed
- `packages/i18n/messages/en.json:801` [consider · cleanup] Many `prepare.*` keys are now unused (en and es)
- `apps/documentation/src/content/docs/backlog/index.mdx:33` [consider · docs] The Prepare rows still advertise a screen that no longer exists
- `apps/kaipu-record/src/renderer/src/pages/export/video-picker.module.css:8` [consider · bug] Picker panel always opens downward inside the scrolling stage
