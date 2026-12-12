# Miss analysis, leader v4

Scope: AO block A (22 missed + 1 partial), AO block B (3 missed), t3code (10 non-hit escaped cases: 4 partial, 2 clear golden-judged-safe, 4 weak/none; #16926 counted on the strict bar).
Method: golden location/cause from `ao-key.json` and `architect/ref/cases-new.tsv`, compared with each run's findings, escalations, sites_not_sent, sites_over_budget and files_reviewed. Site placement checked against `diffs*/<head>.diff` hunks (+/-3 lines). Classified by reading, nothing re-run.

Site placement: every golden site is inside a changed hunk of the diff (bridge.ts:37 and version_refresh.go:319 are in a changed file, line outside a hunk). The CALLERS list only matched at file level, so it is not evidence of a pointer to the site. Four t3code "other side" sites are outside the diff (Orchestrator.ts:3941 for #15631, Orchestrator.ts:2568 for #17145, DesktopSshPasswordPrompts.ts:426 for #25239, ProviderLatestVersions.ts:11 for #33511); none was opened except where noted. No row hit sites_over_budget or a run cap (no `budget` rows), and no run failed (status 0 everywhere).

## AO

| Case | Row | Sev | Stage | Why |
| --- | --- | --- | --- | --- |
| ao-9086 | C2 | low | found-then-dropped | F2's body describes the retireParked save-before-Shutdown window (investigator ran it, "matching window"), but the finding is titled and located on the other ordering bug, so the scorer saw a miss. Site in diff |
| ao-8720 | C1 | low | wrong-question | F0 sits on the same line (workspace.go:198) but asks whether a single 5 s cap fails a first fetch, not per-target budgets in a sequential loop |
| ao-8720 | C2 | low | wrong-question | F1 traces workspace.go:2054-2065 (the check-then-record sequence) for local-vs-remote priority; atomicity of freshness check vs attempt reservation never asked |
| ao-8720 | C3 | low | never-looked | resolver.go was read (cited at :157) but RefreshRemoteHead at :219 is not named anywhere |
| ao-9076 | C1 | low | found-then-dropped | F2's body notes the late recordBoots reads simctl after helpers exist and "hides such a boot", but as a side remark of another finding; the golden race (boot recorded as own) is not stated or tested |
| ao-8832 | C2 | low | wrong-question | Same function as F0 (workspace_file_paths.go:121): asked about deleted rows over the cap, not about changed files from later sources dropped by the global cap |
| ao-9095 | C1 | low | looked-not-sent | Site "scan ordering, precedence" judged safe by `executed` existing ScanSkills tests, which do not probe the .agents-vs-.claude metadata overwrite (weak evidence) |
| ao-9095 | C2 | low | never-looked | No site on plugin dedupe by key-derived name (skill_scan.go:179); the run made 12 turns, 0 escalations |
| ao-9095 | C3 | low | needs-other-knowledge | Needs Claude Code's rule that the command name comes from frontmatter; not in the repo. Also never mentioned |
| ao-9036 | C1 | low | never-looked | daemon.go:206 (startedAt captured after setup) not mentioned; the only daemon.go site was :1516. The claim also needs the documented boundary from docs/telemetry.md |
| ao-9036 | C2 | low | never-looked | startup_timing.go:67 integer-ms conversion never raised; the other site in that file was :81 (allowlist) |
| ao-9036 | C3 | low | never-looked | launch-telemetry.ts:135 (await after listener removed) never raised; file read only |
| ao-9036 | C4 | low | never-looked | performance-telemetry.ts:312 phase attribution never raised; only :151 (version bump) was a site. Also needs browser callback-order knowledge |
| ao-8714 | C2 | low | needs-other-knowledge | GitHub rejects parentheses in artifact names; external API rule, and github-issue-artifact.ts:47 was not examined beyond :29-31 |
| ao-8714 | C3 | medium | looked-not-sent | Golden-judged-safe: ArtifactActionsMenu.tsx:253 dismissed with `cited_guard` by comparing the sibling hook (useSessionWorkspaceFiles.ts:361), which has the same local-daemon-base rewrite |
| ao-8714 | C4 | low | never-looked | ArtifactActionsMenu.tsx:482 (dialog focus restore) never raised; accessibility lane not covered |
| ao-8714 | C5 | low | never-looked | bridge.ts:37 (empty list without window.ao) never raised; file reviewed, line outside any hunk |
| ao-9055 | C1 | low | wrong-question | Same line as F3 (ChatComposer.tsx:2445) and an escalation on it, but asked Enter/Remove, not that the attachment cap counts the submitted files |
| ao-9055 | C3 | low | wrong-question | restoresInFlight was examined (F0, NS :1243) for the gate divergence and offline pause, never for the unowned `delete` in the finally block |
| ao-9055 | C4 | low | wrong-question | Same line as F2 (useConversation.ts:2438), asked about a cancelled file still uploaded, not the lookup after the upload when a restore has failed |
| ao-8764 | C2 | low | never-looked | updateResume.ts:70 (pathname-only comparison); F1 at :30 is another bug in the same file |
| ao-8764 | C3 | medium | found-then-dropped | Partial: F0 names the config===null wait but concludes the restore happens late; golden says it never restores. Leader reading only, no escalation to test the no-machine-paired state |
| ao-8764 | C5 | low | never-looked | UpdateScreen.tsx:90 iOS accessibility gap; file reviewed, never a site. Platform knowledge also needed |
| ao-9194 | i01 | important | wrong-question | F2 and an escalation are on version_recovery.go:60-62, but about the owner check on a kept row; the claim that recovery deletes the journal of a still-starting chat was never asked |
| ao-9194 | i02 | important | never-looked | version_refresh.go:319 (record deleted after resume with no live controller) not raised; the nearby site was :297 (requireNativeHistory), a different claim |
| ao-9309 | i03 | important | never-looked | composerLinks.ts:18 (double-backtick runs) never raised; file listed as reviewed |

## t3code

| Case | Row | Sev | Stage | Why |
| --- | --- | --- | --- | --- |
| #17696 delegated-followup-self-queued | partial | | wrong-question | Investigators asked about the steered untracked run (Orchestrator.ts:6782/6882) and result attribution; the dispatch at :4567 (no linkage for a self-queued run) was not asked. Reading-only evidence on F0 |
| #17145 settle-after-run-dropped | partial | | looked-not-sent | Site ThreadManagementService.ts:760 judged safe, `cited_guard` on the active-run refusal (Orchestrator.ts:2588), which is the golden's refusal. Other side outside the diff |
| #33511 model-refresh-latest-version-cache | partial | | wrong-question | Executed safe on whether model lists refresh without invalidateModelCaches; the 1 h LatestVersions TTL (outside the diff, not in files_reviewed) never asked |
| #27951 auto-resume-archived-parent | partial | | wrong-question | F0 is on the same predicate (ProjectionStore.ts:3978) but about worktree-cleanup consequences; archived or deleted parents never asked. Reading only |
| #16926 restart-send-to-ended-run (strict) | partial | | wrong-question | Executed safe for an `auto` send; explicit `restart_active` to an ended run (golden, :4816) not tried. Lenient hit via another caller |
| #15631 compaction-steer-split | clear safe | | looked-not-sent | ChatView.tsx:2526 judged safe, `cited_guard` on the client gate; server's /compact-only refusal (outside the diff, listed in files_reviewed) never compared |
| #25239 ssh-prompt-queue | clear safe | | wrong-proof | Right claim sent twice; sonnet by reading, opus `cited_guard` "preload has no cancel message", which is the defect's premise cited as a guard |
| #9715 live-buffer-before-coalescing | weak safe | | wrong-question | Two executed probes on the right file: overflow on timer flush and steady-state drain with a stubbed coalescer; a burst of superseded updates charged before coalescing never asked |
| #29909 goal-command-notice | weak safe | | looked-not-sent | Site at the golden line (Orchestrator.ts:5745) dismissed by grep on the converse (other delegated_task producers), not on background command notices |
| #24760 notification-key | other only | | never-looked | ThreadNotificationCoordinator.logic.ts and .tsx listed as reviewed, no site, escalation or finding on the key gate |

## Counts per stage

| Stage | AO (26 rows) | t3code (10 cases) |
| --- | --- | --- |
| never-looked | 12 | 1 |
| looked-not-sent | 2 | 3 |
| wrong-question | 7 | 5 |
| wrong-proof | 0 | 1 |
| found-then-dropped | 3 | 0 |
| needs-other-knowledge | 2 | 0 |
| budget | 0 | 0 |

Cross-cutting notes
- All 12 AO never-looked rows are in files the run listed as reviewed, and all but two golden sites are inside diff hunks (the other two are in changed files): reading a file did not turn into a site.
- The runs with the fewest turns (9095: 12, 8714: 12, 9309: 15, 8764: 17) produced the most never-looked rows. 9036 (29 turns, 5 sites) shows breadth was capped by sites, not turns.
- 12 of 36 rows (AO 7, t3code 5) are wrong-question near misses: the site was reached with a different claim, and the brief fixed one claim per site.
- 6 of 36 rows (AO 2, t3code 3 looked-not-sent, t3code 1 wrong-proof) are dismissals or proofs that rest on an existing guard, a sibling, or existing tests where the cited fact was the defect premise or the test exercised another path.
