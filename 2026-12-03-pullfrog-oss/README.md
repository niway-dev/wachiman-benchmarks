# Pullfrog for OSS: Remotion pilot

Seven merged Remotion PRs, seven public Pullfrog reviews, four inline findings and zero live Wachiman/Pullfrog pairs. The local replay targets the two reviews with inline findings. This is a targeted pilot and cannot estimate either reviewer's overall catch rate.

## Sources and selection

- [Pullfrog for OSS directory](https://pullfrog.com/for-oss), captured on 2026-12-03. [projects.csv](projects.csv) records the 40 repositories listed on the page.
- GitHub search used `repo:remotion-dev/remotion is:pr is:merged commenter:app/pullfrog`, sorted by update date. [remotion-candidates.csv](remotion-candidates.csv) records seven meaningful or large diffs among the recent results, with the exact head each Pullfrog review names. File and line counts describe the PR at collection time.
- [Live pair inventory](pairs/pairs.md). The [two gradient findings](https://github.com/remotion-dev/remotion/pull/13712#pullrequestreview-6137748991) cover seam consistency and render texture geometry. The [two CLI findings](https://github.com/remotion-dev/remotion/pull/13722#pullrequestreview-6148628735) cover positional arguments after a typo and documented flags that validation rejects.

## Local replay
The pilot was stopped during checkout at the owner’s request to conserve model usage. No Wachiman result was produced.

The Pullfrog review footers identify the runs as initial reviews and name `gpt-6.2-sol`. Wachiman runs locally in patrol mode on the reviewed head, using the merge base of the recorded base and head. Each reviewed head in the pilot is one commit above its merge base. These are reruns with different execution environments. The local runner is Wachiman 1.24.0 with a signed-in Claude subscription and Anthropic API key unset. The local mode and verification flags are fixed at patrol and no verification for both runs.

| PR | Base label SHA | Merge base | Reviewed head |
| --- | --- | --- | --- |
| 13712 | fb0ecaa8cf6fe9d0b1cb5076a9656e9eba19fc56 | fb0ecaa8cf6fe9d0b1cb5076a9656e9eba19fc56 | 3b7931ad9c8f336831df961b4840be57d2cade16 |
| 13722 | fa0b34a886f876a786a1061698db6298c56e45e5 | 9d643108808e4ee9a2863afc2085e2f10aa4c0e9 | cb47ab5573c4825f6f529aed359f9993dec3e31e |

## Pullfrog findings

- **Gradient seams.** The follow-up changed the shader to measure repeating gradients in fragment pixels and calculate the wrap from the nearest stop. This directly addresses the reported mixed-color seam. [Review comment](https://github.com/remotion-dev/remotion/pull/13712#discussion_r4759160857) · [Fix](https://github.com/remotion-dev/remotion/commit/d012b22bbe49386497aaba03594dd21a883cf4ab).
- **Gradient angle.** The same follow-up accounts for the output scale in the projection, addressing the angle shift at non-uniform effect output sizes. [Review comment](https://github.com/remotion-dev/remotion/pull/13712#discussion_r4759160884) · [Fix](https://github.com/remotion-dev/remotion/commit/d012b22bbe49386497aaba03594dd21a883cf4ab).
- **Bundle entry point.** Source inspection confirms the new parser leaves the value following an unknown flag in the positional arguments, and bundle treats the first positional argument as the explicit entry point. [Review comment](https://github.com/remotion-dev/remotion/pull/13722#discussion_r4767835828) · [Parser](https://github.com/remotion-dev/remotion/blob/cb47ab5573c4825f6f529aed359f9993dec3e31e/packages/cli/src/parse-command-flags.ts#L158-L164) · [Bundle](https://github.com/remotion-dev/remotion/blob/cb47ab5573c4825f6f529aed359f9993dec3e31e/packages/cli/src/bundle.ts#L36-L56).
- **Bundle image formats.** Source inspection confirms the shared option is read by both the still and video validators when bundle asks for both defaults. This makes a value supported by only one validator fail even where the docs list it. [Review comment](https://github.com/remotion-dev/remotion/pull/13722#discussion_r4767835841) · [Defaults](https://github.com/remotion-dev/remotion/blob/cb47ab5573c4825f6f529aed359f9993dec3e31e/packages/cli/src/get-render-defaults.ts#L110-L116).

## Cost

Pullfrog charges zero for the service on public repositories. For accepted OSS projects it funds a specified set of models. Other configurations can use an existing subscription, a provider API key, or Pullfrog Router at provider cost. The Organization plan is $30/month or $300/year for access to private organization repositories and hosted features. [Billing](https://pullfrog.com/docs/billing) · [Model access](https://pullfrog.com/docs/model-access).

The per-review Pullfrog amount was not published in the seven review bodies. The two pilot reviews' linked workflow logs also had no explicit dollar amount. Both jobs reported BYOK authentication enabled and standard routing for GPT-6.2 Sol. The logs do not show a billable amount. [Gradient job](https://github.com/remotion-dev/remotion/actions/runs/46717004926/job/142891743754) · [CLI job](https://github.com/remotion-dev/remotion/actions/runs/46856101879/job/143372951558).

The benchmark continued on smaller diffs in [the focused pilot](focused/README.md).
