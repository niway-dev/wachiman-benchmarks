# Findings to check: sentry

## Repository `~/.cache/wachiman-martian/repos/sentry`, head `pr-67876-flat`, base `f3b740199ef0b8057c2c68a377fd3b4d42346deb`

### F038
`src/sentry/integrations/github/integration.py:423`

**GitHub request failures during OAuth become a 500**

`safe_urlopen` is outside the `try`, which covers only reading and parsing the body. `get_user_info` at line 434 calls `raise_for_status()` (`identity/github/provider.py:16`) and is not caught either.

A timeout, connection or SSL error on the token exchange, or a 401, 403 or 5xx from `/user`, raises out of the pipeline view instead of showing the install error page. `OAuth2CallbackView.exchange_token` catches `SSLError` and `ConnectionError` for the same request (`identity/oauth2.py:286-308`).

Catch request and decode errors around both calls, log them, and return `error(...)`.

### F042
`tests/sentry/integrations/github/test_integration.py:396`

**test_installation_not_found no longer exercises the 404 path**

The assertion changed from `The GitHub installation could not be found.` to `Invalid installation request.`. The new second request sends `state=ddd023d8...`, which is not the pipeline signature `9cae5e88...`, so it fails at the state check (integration.py:412) and never reaches `build_integration`. `build_integration` is where the 404 becomes `IntegrationError("The GitHub installation could not be found.")` (integration.py:354-356). The test name now covers state-mismatch handling, not the missing installation, and no test covers the 404 path any more. Use the valid state `9cae5e88803f35ed7970fc131e6e65d3` so the flow reaches `build_integration`, keep the old assertion, and add a separate test for a state mismatch.

### F052
`tests/sentry/integrations/github/test_integration.py:396`

**test_installation_not_found no longer reaches the not-found path**

The test sends `state=ddd023d87a913d5226e2a882c4c4cc05`, but the pipeline's signature is `9cae5e88803f35ed7970fc131e6e65d3`. The request fails the state check at `integration.py:412`, so the mocked 404 for the installation is never requested.

The expected text changed from "The GitHub installation could not be found." to "Invalid installation request.", which hides this. The 404 handling in `build_integration` is now untested by this test.

Stub the OAuth calls, use the correct state, send the installation id again after OAuth, and restore the original assertion.

### F104
`src/sentry/integrations/github/integration.py:141`

**`_(error_short)` drops these strings from translation extraction**

`makemessages` extracts only literals passed to the gettext functions. The short messages are now plain literals passed as `error_short` and translated through a variable, including the two that were previously written as `_("...")`. They will drop out of the message catalog. Wrap each literal in `_()` at the call sites and in the default, and use `error_short` directly here.

## Repository `~/.cache/wachiman-martian/repos/sentry`, head `pr-93824-flat`, base `de11fb0166a7244115bb066edd65ec0d6b7e365c`

### F058
`src/sentry/spans/consumers/process/flusher.py:301`

**Redis memory is queried once per flusher process on every submit**

Every per-process `SpansBuffer` uses the same `get_redis_client()` cluster. With N processes, this loop runs `INFO` on the whole cluster N times and lists every node N times. The used/available ratio is unchanged, so the extra calls add nothing when `max-memory-percentage < 1.0`. Query one buffer only.

### F070
`src/sentry/spans/consumers/process/flusher.py:32`

**Docstring still says one process per shard**

The class docstring says 'Creates one process per shard' (flusher.py:32). The new code creates `min(max_processes, len(assigned_shards))` processes. Shards are shared round-robin when `--flusher-processes` is lower (flusher.py:60-66), and the default of 1 yields a single process for all shards. The docstring also never documents the new `max_processes` parameter.

### F108
`src/sentry/spans/consumers/process/flusher.py:300`

**Memory info is queried once per flusher buffer against the same Redis cluster**

Every `SpansBuffer` uses the same `get_redis_client()` (buffer.py:161-163). `submit` now calls `buffer.get_memory_info()` for each per-process buffer (flusher.py:300-301). That repeats the same cluster-wide memory scan N times per submit when `spans.buffer.max-memory-percentage < 1.0`. The used/available sums scale together, so the ratio is unchanged but the Redis load is N times higher. Query one buffer, or keep a single main-process buffer for this.

## Repository `~/.cache/wachiman-martian/repos/sentry`, head `pr-95633-flat`, base `fd358e8a388939959369f08f616e29552cdaf96e`

### F008
`tests/sentry/remote_subscriptions/consumers/test_queue_consumer.py:378`

**Integration test does not cover the strategy lifecycle the factory actually has**

`test_factory_creates_thread_queue_parallel_strategy` creates one strategy and then calls `factory.shutdown()`. It never closes the strategy and never calls `create_with_partitions` a second time, which is what happens on every rebalance. It also never checks the `+1` conversion in `commit_offsets` (result_consumer.py:249-252). An end-to-end test of create, submit, close, create again, submit and commit would have caught the pool-reuse bug. The strategy's commit thread is also left running when the test ends.

### F011
`tests/sentry/remote_subscriptions/consumers/test_queue_consumer.py:200`

**`total_items > 0` races the worker threads**

The workers start consuming as soon as each item is put, and the processor is trivial. They can drain all 10 items before `get_stats()` runs, which fails this assertion intermittently. Block the processor on an event until the stats have been read.

### F017
`tests/sentry/uptime/consumers/test_results_consumer.py:1987`

**Graceful-shutdown test runs the real processor in worker threads and asserts almost nothing**

The processor is not mocked here, unlike the sibling tests. Worker threads therefore run the real `UptimeResultProcessor.__call__` on their own DB connections. The test's rows sit inside the test transaction and are invisible to those connections, and the `self.feature(...)` context in `send_result` has already exited (lines 103-109).

The only assertion is `factory.queue_pool is None` (line 2005), which `factory.shutdown()` sets unconditionally (result_consumer.py:183-185). Nothing checks that queued items were drained or that workers exited.

None of the new tests call `consumer.close()` or `terminate()` on the returned strategy. `SimpleQueueProcessingStrategy` starts a daemon commit thread (queue_consumer.py:270-271) that runs forever after `factory.shutdown()` only shuts the pool. Mock the processor here and also close the strategy. Assert that the worker threads are no longer alive and that the queues are empty.

### F041
`tests/sentry/uptime/consumers/test_results_consumer.py:1780`

**"Concurrent subscriptions" test does not check concurrency**

The test only asserts `call_count == 2` (line 1820). The mocked processor returns immediately, so it passes with serial execution. Queue assignment is `hash(group_key) % num_queues` (queue_consumer.py:202). With `max_workers=2` and Python's per-process string hash randomization, the two subscriptions can land in the same queue and run serially. To test concurrency, make the processor block on a `threading.Barrier` or `Event` that both calls must reach, and assert on the worker thread identities. If it only checks that both messages are processed, rename it.

### F076
`src/sentry/remote_subscriptions/consumers/queue_consumer.py:338`

**After a rebalance, the reused dead queue pool drops and commits every result**

The factory builds one `FixedQueuePool` in `__init__` (result_consumer.py:133) and passes it to every strategy that `create_with_partitions` returns (result_consumer.py:255). `close()` (line 338) and `terminate()` (line 342) shut that shared pool down.

Sequence:
1. A rebalance revokes partitions, and Arroyo closes the strategy. The queues are shut down and the workers exit.
2. On the next assignment, the same factory creates a new strategy with the same dead pool.
3. In `submit`, `add_offset` runs, then `work_queue.put` (line 212) raises `queue.ShutDown`.
4. The `except Exception` at line 317 catches it and marks the offset complete.
5. The new commit thread commits it.

From then on, every uptime result is consumed and committed without being processed. Only log lines show it.

Fix: let each strategy own its pool. Build a new `FixedQueuePool`, with a new `OffsetTracker`, inside `create_thread_queue_parallel_worker`, and keep `factory.shutdown()` as a final cleanup. A fresh tracker matters: reusing the old one would keep offsets and `last_committed` values for partitions this consumer no longer owns.

### F088
`src/sentry/remote_subscriptions/consumers/queue_consumer.py:129`

**Workers exit on the shutdown flag without draining, although shutdown(immediate=False) suggests draining; close() never does a final commit**

`shutdown()` sets `worker.shutdown = True` (234) and then calls `q.shutdown(immediate=False)` (238), which is meant to let consumers drain the queue. `run` checks `while not self.shutdown` (129), so each worker leaves its loop after the item it is processing and leaves the rest of its queue unprocessed. `close()` also never calls `commit_function` for offsets that finished since the last 1s tick. Nothing is lost, because the work is redone after the rebalance. Every revoke still reprocesses up to a second of completed results plus whatever was queued. The result processors are not obviously idempotent. Either drain properly and do a final commit in `close()`, or remove the `immediate=False` / drain wording.

### F091
`tests/sentry/uptime/consumers/test_results_consumer.py:1982`

**Offset-gap test stops before the consumer commits past the gap**

The test claims gaps prevent committing past 101, but the next commit tick commits 104.

- With offsets 100, 102 and 103, the first tick commits 100 (reported as 101). `mark_committed` leaves `{102, 103}` (`queue_consumer.py:103-105`).
- On the next tick, `start = max(last_committed + 1, min_offset)` is `max(101, 102) = 102` (`queue_consumer.py:86`). The gap at 101 is skipped, 103 becomes committable, and 104 is committed.

The test breaks out about 0.2s after the first commit, so it never sees the second tick 1s later. Decide which behaviour is intended. If gaps must block, `get_committable_offsets` needs fixing. If skipping gaps is fine (compacted or transactional topics), the test should expect 104. Either way, wait through at least two ticks.

### F099
`src/sentry/remote_subscriptions/consumers/queue_consumer.py:185`

**Queues are unbounded, so there is no backpressure**

`queue.Queue()` has no `maxsize`, and `submit` never blocks or rejects a message. The class docstring (line 253) promises "Natural backpressure when queues fill up", but the queues never fill.

With a Kafka backlog, for instance after downtime or while handlers are slow, the main thread reads messages as fast as Kafka delivers them. Every payload is held in memory, and `OffsetTracker.all_offsets` grows with them. This can end in an OOM kill, after which the backlog is read again.

Fix: bound the number of in-flight items, and raise Arroyo's `MessageRejected` from `submit` when the limit is reached. Raise it outside the broad `except` at line 317, which would otherwise swallow it and mark the offset complete.

### F106
`tests/sentry/uptime/consumers/test_results_consumer.py:1970`

**Offset-gap test does not prove the gap blocks commits; the implementation commits past the gap on the next tick**

The test submits offsets 100, 102 and 103 and expects "no commit past the gap". It stops after the first commit (101) plus a 0.2s sleep, so it never sees the second commit.

The second commit does happen. After `mark_committed(p, 100)`, `all_offsets` becomes {102, 103} and `last_committed` is 100 (queue_consumer.py:100-105). On the next `get_committable_offsets` call, `min_offset` is 102, so `start = max(101, 102) = 102` (queue_consumer.py:83-86). Offsets 102 and 103 are contiguous and not outstanding, so `highest_committable` is 103. The commit loop then commits 104, roughly 1s later (queue_consumer.py:273-289).

The gap therefore blocks nothing for longer than one commit tick. The assertions at lines 1975-1983 hold only because of the short observation window. Either the test should wait for at least two commit ticks and assert the intended behaviour, or `OffsetTracker` should stop skipping the gap. If skipping is intended (Kafka offsets can have holes), the test name and docstring are wrong.

### F114
`src/sentry/remote_subscriptions/consumers/queue_consumer.py:287`

**Arroyo commit callback is invoked from a background thread**

`_commit_loop` (273-291) runs on its own thread and calls `commit_function`, which in the factory wraps arroyo's `commit` (result_consumer.py:249-252). Arroyo's commit callback is normally called from the processor's main thread, and the Kafka consumer wrapper keeps Python-side state (staged offsets, assignment checks). Is calling it concurrently with `poll` safe in the pinned arroyo version? After a revoke, a late commit for an unassigned partition would raise inside the loop and be swallowed by `logger.exception` (290-291). A safer shape is to have `poll()` (327), which runs on the main thread, collect committable offsets and call commit itself. I could not read arroyo here, so this is a question.

## Repository `~/.cache/wachiman-martian/repos/sentry-greptile`, head `pr-2-flat`, base `28e3db2520d4ea28c57b08da57b83917ba7b2e15`

### F061
`src/sentry/scripts/spans/add-buffer.lua:63`

**Spans over the 1000 limit are now deleted silently**

`zpopmin` permanently removes the spans with the lowest `end_timestamp_precise` once a segment holds more than 1000. The script returns nothing about this, and the Python side removed the `segment_span_count_exceeded` metric and error log.

Trigger: a trace segment with 1500 spans is flushed with 1000, and 500 are lost with no metric or log. Operators cannot tell that truncation happened or how often.

Return the number of popped members from the script and emit a metric for it in `process_spans`.

### F081
`src/sentry/spans/consumers/process/factory.py:131`

**Hard KeyError if end_timestamp_precise is missing**

Could this be a problem? Hard KeyError if end_timestamp_precise is missing It would matter when A span message without the field would fail the batch. The review could not verify: The sentry_kafka_schemas ingest_spans_v1 schema, to see whether the field is required. Can you confirm?

## Repository `~/.cache/wachiman-martian/repos/sentry-greptile`, head `pr-3-flat`, base `83f40559985e1365a43f35ba3febb7ea4fabb5d5`

### F082
`src/sentry/testutils/factories.py:344`

**Test factory sets `sample_rate` without the validation production uses, and swallows all errors**

`_set_sample_rate_from_error_sampling` runs on every `store_event` call in the suite. It applies the rate whenever it is truthy, with no allowlist check and no `0 < rate <= 1` check, and it wraps both steps in `except Exception: pass`. Production only sets `sample_rate` for allowlisted projects with a rate in (0, 1] (event_manager.py:776-787). A test that sends a rate above 1 or a negative one would store a weight that production would never produce. Reuse the production helper, or at least mirror its range check and narrow the exception handling.

### F111
`src/sentry/api/helpers/error_upsampling.py:27`

**60s eligibility cache contradicts the docstring, and its invalidator is never called**

`_are_all_projects_error_upsampled` says it "reads the allowlist configuration fresh each time ... intentional to ensure we always have the latest configuration state" (lines 50-53). The only caller wraps it in a 60s cache (lines 27-38), so the docstring is wrong. `invalidate_upsampling_cache` has no caller in src/ (grep found only its definition). Its docstring says it "should be called when the allowlist configuration changes", but the allowlist is an option (options/defaults.py:3464), and nothing hooks option changes. Event ingestion reads the option fresh (event_manager.py:776). For up to 60s after an allowlist change, the stats endpoint can therefore disagree with ingestion. Either drop the cache, since `options.get` is already cheap and cached in-process, or delete the dead invalidator and fix the docstring.

## Repository `~/.cache/wachiman-martian/repos/sentry-greptile`, head `pr-5-flat`, base `49a275847631e231672d01b5dcd66558c069d25b`

### F009
`src/sentry/projectoptions/defaults.py:205`

**With the default now "off", new projects ignore the organization's autofix default**

`set_default_project_autofix_automation_tuning` (`src/sentry/seer/similarity/utils.py:430-436`), called on project creation, writes the organization's default to the project option `sentry:default_autofix_automation_tuning`. The option that is read is `sentry:autofix_automation_tuning` (`src/sentry/seer/issue_summary.py:253`).

So an organization with its default set to `medium` creates a project that falls back to this registered default, which is now `off`: autofix is silently disabled. The wrong key predates this change, which used to leave such projects at `low`. Write `sentry:autofix_automation_tuning` in that helper.

### F015
`static/app/views/performance/newTraceDetails/traceTabsAndVitals.tsx:27`

**Right-hand loading placeholders lost their gap**

Both groups used `FlexBox`, with `align-items: center` and `gap: space(1)`. The first group (line 22) keeps them, but this second `<Flex>` has neither, so the three 100px placeholders are no longer spaced. Use `<Flex align="center" gap={space(1)}>`.

### F021
`src/sentry/replays/endpoints/project_replay_summarize_breadcrumbs.py:153`

**Error timestamps (seconds) are compared with rrweb event timestamps (likely milliseconds), so errors are not interleaved chronologically**

`gen_request_data` yields an error while `error_events[error_idx]["timestamp"] < event.get("timestamp", 0)`. The error timestamp comes from the nodestore event body (`data.get("timestamp")`, line 115), which is epoch seconds. The replay event's top-level `timestamp` is the rrweb timestamp. `src/sentry/replays/testutils.py:32-33` has an `ms()` helper for rrweb data, and `event_parser.py` prints `event.get("timestamp")` directly (line 182). If those are milliseconds (~1.7e12), every error (~1.7e9) is `<` the first event's timestamp. All errors are then emitted before the first breadcrumb, which defeats the 'chronological order' the docstring promises. The new tests use seconds for both sides (e.g. test lines 149-188), so they cannot catch this. I did not read the replay ingest to confirm the unit, so please confirm it and normalise one side (e.g. multiply the error timestamp by 1000, or divide the event timestamp by 1000) if it is ms.

### F025
`static/app/views/explore/hooks/useTraceItemAttributeKeys.tsx:53`

**Attribute keys can stay loading forever after leaving the page mid-request**

`queryFn` calls `api.requestPromise` through a component-bound `useApi()` client (`useGetTraceItemAttributeKeys.tsx:60,77`). On unmount, `useApi` calls `api.clear()`. A cancelled request then runs neither `success` nor `error` (`api.tsx:358-359`, `377-379`), so the promise never settles.

The React Query cache outlives the component. Trigger: open Explore, leave before the keys arrive, then come back with the same page filters. The query key is identical, and as I understand React Query, the new observer joins the still-pending fetch. `attributes` then stays empty and `isLoading` stays true until a full reload. I did not read the React Query source, which is not in the checkout.

The old `useApiQuery` path did not use a client that is cleared on unmount. Use a client that survives unmount, for example `useApi({persistInFlight: true})` in this hook.

### F062
`static/app/views/settings/organizationIntegrations/detailedView/integrationLayout.tsx:247`

**Flex.Item grow={1} is not equivalent to the removed `flex: 1`**

The removed FlexContainer used `flex: 1`, which is `1 1 0%`. `<Flex.Item grow={1}>` renders `flex-grow: 1; flex-shrink: 1; flex-basis: auto` (static/app/components/core/layout/flex.tsx:35-46). With basis `auto`, the description/feature column is sized from its content before the free space is shared, so the sibling `Metadata` column can be squeezed differently from before. `<Flex.Item flex="1">` (flex.tsx:37-40) keeps the old behaviour. The visual effect is small, but this is meant to be a no-op refactor.

### F120
`src/sentry/integrations/source_code_management/commit_context.py:602`

**Brackets in an issue title can break the Markdown link**

The title is now placed inside link text, `[**{title}**]({url})`, and may be cut at 50 characters. A title such as `KeyError: ['a_long_key...` then has an unmatched `[` or `]`, and the comment can render broken link syntax instead of a link to the issue. Escape `[` and `]` after truncating.
