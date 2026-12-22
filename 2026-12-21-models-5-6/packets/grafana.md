# Findings to check: grafana

## Repository `~/.cache/wachiman-martian/repos/grafana`, head `pr-106778-flat`, base `15e1aa88551d925a80796a966e52f2b7a178203b`

### F029
`public/app/features/alerting/unified/hooks/useAbilities.ts:245`

**Federated rule groups are no longer treated as immutable in the legacy CombinedRule path**

`useAllAlertRuleAbilities(rule: CombinedRule)` used to compute `isFederated = isFederatedRuleGroup(rule.group)`. It now delegates to `useAllRulerRuleAbilities(rule.rulerRule, groupIdentifierV2)`, which hardcodes `isFederated = false` (lines 243-245) and has no access to the group's `source_tenants`. This hook is still used by the legacy `components/rules/RuleActionsButtons.tsx:57` and by `useAlertRuleAbility` callers. A Mimir federated rule group can therefore get Update/Delete/Pause enabled, which was previously blocked via `immutableRule`. `isFederatedRuleGroup` is still used elsewhere (RulesGroup.tsx:61, RuleDetailsButtons.tsx:38), which shows federated groups are still meant to be read-only. Keep the federated check in the CombinedRule wrapper, or pass it into the shared hook.

### F036
`public/app/features/alerting/unified/rule-list/GrafanaRuleListItem.tsx:40`

**View link lost its returnTo parameter**

The removed `GrafanaRuleListItem` built `href` with `createRelativeUrl(..., { returnTo: createReturnTo() })`. The new one links to `/alerting/grafana/${uid}/view` with no `returnTo`. The sibling `DataSourceRuleListItem.tsx:36-42` still adds it. Users following the link from the Grafana list therefore get no return target on the details page. I did not read the consumer of `returnTo`, so I could not confirm the exact effect.

### F040
`public/app/features/alerting/unified/rule-list/GrafanaRuleListItem.tsx:22`

**Dead `operation` prop and redundant checks after removing Creating/Deleting states**

No caller passes `operation` any more (GrafanaGroupLoader.tsx:70-77 and FilterView.tsx:157-161 omit it), so the prop, the `RuleOperation` import and `operation={operation}` are dead. Lines 51 and 41-45 also re-check and optional-chain things already guaranteed by the type (`rule && rule.type === PromRuleType.Alerting` after `prometheusRuleType.grafana.alertingRule(rule)`, `rule?.health` on a required prop). Drop the prop and simplify these.

## Repository `~/.cache/wachiman-martian/repos/grafana`, head `pr-107534-flat`, base `d9a8253640464014aa3662c91131278990cfb828`

### F068
`public/app/plugins/datasource/loki/shardQuerySplitting.test.ts:112`

**Changed assertion hardcodes 5 interpolation calls (1 initial + 4 sub-requests), which locks in repeated interpolation**

The assertion changed from `interpolateVariablesInQueries` called 1 time to `applyTemplateVariables` called 5 times. The 5 is the first call in `runShardSplitQuery` (shardQuerySplitting.ts:52) plus one call per shard-group sub-request through `runSplitQuery` (querySplitting.ts:299). The test fixture has 5 shards, which give 4 request groups, so the number only holds for this fixture.

The PR body ("Advanced Query Processing Architecture") does not document this behaviour change. The test now treats re-interpolation per sub-request as intended. It also cannot see the third pass in the real `runQuery`, because `runQuery` is mocked at line 62.

Is 5 the intended contract, or should interpolation happen once per `runShardSplitQuery`? If once is intended, the expectation should be 1 and the code should change. If 5 is intended, the test should say why instead of hardcoding the shard-group count.

The same fixture's `applyTemplateVariables` mock (line 56) mutates the target in place. That is why the sub-request calls still see an interpolated `expr`, so the call count would not catch a non-idempotent second pass.

### F109
`public/app/plugins/datasource/loki/shardQuerySplitting.test.ts:112`

**Rewritten assertion expects 5 interpolations of a single query**

The assertion changed from one `interpolateVariablesInQueries` call to five `applyTemplateVariables` calls for a single target. The five are one call in `runShardSplitQuery` plus one in `runSplitQuery` for each of the 4 shard sub-requests. `runQuery` is mocked, so the further call in `DataSourceWithBackend.query` is not counted.

Is re-interpolating an already interpolated query in every sub-request intended? The PR description does not describe this behaviour. As written, the test locks it in. A check that the query reaching the backend was interpolated once, including ad hoc filters, would test what the test name says.

## Repository `~/.cache/wachiman-martian/repos/grafana`, head `pr-80329-flat`, base `a886bd3c79a417a70b51509384d1f1ec3e87e96b`

### F096
`pkg/services/cleanup/cleanup.go:77`

**Docs still say temporary files are cleaned every 10 minutes**

`docs/sources/setup-grafana/image-rendering/_index.md:27` and `docs/sources/dashboards/create-reports/index.md:136` both say the background job runs every 10 minutes. With this change it runs every minute. Update both if the new interval stays.

## Repository `~/.cache/wachiman-martian/repos/grafana`, head `pr-90045-flat`, base `66c4dff17e9147b11fb9b14c6ed63089a599da65`

### F018
`pkg/tests/apis/playlist/playlist_test.go:132`

**Mode 3 integration runs read the legacy API right after k8s writes, but legacy writes are now asynchronous**

`doPlaylistTests` includes 'Do CRUD via k8s (and check that legacy api still works)'. That subtest creates playlists through the k8s client and immediately checks `/api/playlists` (lines 522-531). It then calls `getFromBothAPIs` and compares the resource version after an Update (line 551). In mode 3 the legacy write is now done in a goroutine after the response (dualwriter_mode3.go:50-57, 134-141). The new subtests at lines 132 and 191 can therefore fail or flake whenever the legacy write has not finished, or has been cancelled (see the context finding). There is no wait or retry in the test. I did not run the tests, so how often this triggers is unconfirmed.

### F030
`pkg/apiserver/rest/dualwriter_mode3.go:56`

**Legacy write errors are no longer logged in any of the four async paths**

The previous synchronous code logged legacy failures (`unable to create object in legacy storage`, `could not update object in legacy store`, and so on). The new goroutines at lines 56, 113, 140 and 166 only observe a histogram with `is_error`. The error value, the object name and the timeout cause (`legacy ... timeout`) are discarded, and the cause strings are never surfaced anywhere. An operator cannot tell which object failed to replicate to legacy. Log `err` with `log.Error` before recording the metric.

### F043
`pkg/apiserver/rest/dualwriter_mode3.go:139`

**Legacy Update recomputes the object instead of writing what storage saved**

`objInfo` is now passed straight to `Legacy.Update`, which calls `objInfo.UpdatedObject(ctx, old)` against the legacy object (`pkg/registry/apis/playlist/legacy_storage.go:142-147`). For a patch, this applies the patch to legacy state rather than copying the stored result.

Example: unified has `{title: A, items: [x]}` and legacy has `{title: A, items: []}` after an earlier failed legacy write. A merge patch of `title: B` gives unified `{B, [x]}` and legacy `{B, []}`. The previous code wrapped the storage result in `updateWrapper`, so legacy received `{B, [x]}`. It also re-runs the request's transformers in the background.

Pass `&updateWrapper{upstream: objInfo, updated: res.DeepCopyObject()}`.

### F064
`pkg/tests/apis/playlist/playlist_test.go:132`

**The "mode 3" integration tests actually run mode 1**

A fresh test instance has no stored mode, so `SetDualWritingMode` defaults to `Mode1` (`dualwriter.go:188-196`). It only handles the 1↔2 transitions (`dualwriter.go:198-218`). With a desired mode of `Mode3` it returns `Mode1`, and `builder/helper.go:184` builds a mode 1 writer.

The "file, mode 3" and "unified storage, mode 3" subtests (and the skipped etcd one) therefore never run `DualWriterMode3`, and they pass whatever it does. Either add the transition to mode 3, if it is intended, or seed the stored mode to `3` in the test.

### F069
`pkg/apiserver/rest/dualwriter_mode3.go:50`

**Unordered goroutines can apply legacy writes out of order**

Each mutation starts its own goroutine, and nothing orders writes to the same object.

- A client creates playlist `x` and deletes it right away. The legacy Delete can run first, its `Get` returns NotFound (`legacy_storage.go:171-173`), and the legacy Create then inserts `x`. Legacy keeps a playlist that unified storage has deleted.
- Two quick updates can likewise leave legacy with the older one.

This matters more once the cancellation problem is fixed and these writes actually complete. Either write legacy synchronously (log the error and still return the unified result) or serialize the writes per object.

### F105
`pkg/apiserver/rest/dualwriter_mode3_test.go:31`

**Unit tests never verify the legacy write**

The legacy and storage mocks share one `mock.Mock`, so their identically named expectations are interchangeable. No test waits for the goroutine or asserts that legacy was called, or with what context or object.

Removing the legacy write, or having it cancelled as happens now, would leave these tests passing. Use separate mocks, and have the legacy expectation signal a channel that the test waits on and that checks `ctx.Err()`.

### F118
`pkg/apiserver/rest/dualwriter_mode3.go:55`

**Legacy write failures are no longer logged**

The errors from `Legacy.Create` (line 55), `Delete` (112), `Update` (139) and `DeleteCollection` (165) only set the `is_error` metric label. The previous code logged each of them with `log.Error`.

When a legacy write fails, the request still succeeds, and nothing records which object diverged or why. For playlists, `DeleteCollection` always returns "not implemented" (`legacy_storage.go:192`), and that is now silent too.

Fix: log the error inside each goroutine, with the request's `log` (name, kind, method).

## Repository `~/.cache/wachiman-martian/repos/grafana`, head `pr-97529-flat`, base `871af07203177ce59a24e742107119409274f48a`

### F001
`pkg/storage/unified/resource/server.go:452`

**Requests are no longer rejected after Stop()**

`Stop` sets `s.initErr` to "service is stopping" / "service is stopped" (server.go:321-339). Every request method used to return that error through `s.Init(ctx)`, because `once.Do` is a no-op after the first call. The PR removes those guards from Create, Update, Delete, Read, List, Watch, Search, History, Origin, IsHealthy, PutBlob and GetBlob. After `Stop`, writes and reads now go straight to the backend, and the `initErr` assignments in `Stop` are never read again. If rejecting requests during shutdown is still wanted, it needs an explicit check. Otherwise the dead `initErr` writes in `Stop` should be dropped.

### F054
`pkg/storage/unified/resource/server.go:258`

**Init failure in NewResourceServer leaks the cancel context and any already-started work**

If `s.Init(ctx)` fails, `NewResourceServer` returns `nil, err` (lines 258-262) without calling `cancel()` and without stopping the lifecycle hook. `search.init` can already have started its event goroutine (search.go:207-213), and `lifecycle.Init` can already have opened the DB. If `initWatcher` is what fails, both stay running with no handle left to stop them. The goroutine at search.go:207 uses `context.Background()` and never exits. Calling `s.cancel()` on the error path, and ideally `lifecycle.Stop`, would avoid the leak.
