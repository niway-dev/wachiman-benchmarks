# Ranker tier 2: v1.25.0

- Engine: v1.25.0, commit 718e7d649a76690cca894bef553ff5d431699567
- Source: GitHub niway-dev/wachiman; pull requests #362, #363, #365, #366, #367, #368, #369, #371, #375, #377, #378, #379, #380, #382, #383, #385, #386, #387, #388, #389
- Labels: Haiku reads every distinct finding once (prompt t2-1); Sonnet re-reads a seeded 10% sample (seed 1). Both are cached in `labels.jsonl`.
- A finding is counted once per pull request and section. A finding that appears in two reviews of one pull request with the same text is one finding.

## Reviews

67 reviews: 4 with a Probably minor section, 63 without. Engine versions: 1.24.0 (state) (3), v1 (64).

| PR | Review | Commit | Engine | Section | Main | Minor |
| --- | --- | --- | --- | --- | --- | --- |
| #362 | 6159713421 | 4b49068 | v1 | no | 8 | 0 |
| #362 | 6159935294 | 236fd29 | v1 | no | 0 | 0 |
| #362 | 6161855349 | cf1c11a | v1 | no | 4 | 0 |
| #362 | 6161966800 | 7f01338 | v1 | no | 0 | 0 |
| #362 | 6175167307 | b42731e | v1 | no | 2 | 0 |
| #362 | 6175289057 | 1cd6074 | v1 | no | 0 | 0 |
| #362 | 6176293359 | fca092d | v1 | no | 0 | 0 |
| #363 | 6161979208 | 2a5bada | v1 | no | 53 | 0 |
| #365 | 6162100244 | 544903c | v1 | no | 3 | 0 |
| #365 | 6162144825 | 145fc6f | v1 | no | 1 | 0 |
| #365 | 6175174911 | 8e782c2 | v1 | no | 0 | 0 |
| #366 | 6163977962 | c490adf | v1 | no | 4 | 0 |
| #366 | 6164034364 | c80a429 | v1 | no | 2 | 0 |
| #366 | 6175170211 | 7bd23d9 | v1 | no | 2 | 0 |
| #366 | 6175282516 | 37a19cd | v1 | no | 0 | 0 |
| #367 | 6176178388 | 298cf98 | v1 | no | 1 | 0 |
| #368 | 6176290645 | 8524c0b | v1 | no | 4 | 0 |
| #369 | 6176824932 | 22a101c | v1 | no | 4 | 0 |
| #371 | 6181206290 | cf139bc | v1 | no | 5 | 0 |
| #371 | 6181605698 | 215d7fe | v1 | no | 2 | 0 |
| #371 | 6182095398 | 49235c8 | v1 | no | 0 | 0 |
| #375 | 6181615315 | dbd9c7c | v1 | no | 6 | 0 |
| #375 | 6182105351 | f616784 | v1 | no | 4 | 0 |
| #375 | 6182547018 | 6c70032 | v1 | no | 0 | 0 |
| #377 | 6182097833 | b918095 | v1 | no | 18 | 0 |
| #377 | 6182576732 | 747c839 | v1 | no | 10 | 0 |
| #377 | 6183062809 | 77e41a1 | v1 | no | 1 | 0 |
| #378 | 6182792632 | d12a08e | v1 | no | 5 | 0 |
| #378 | 6183061749 | 5f1b290 | v1 | no | 1 | 0 |
| #379 | 6184294427 | 244a142 | v1 | no | 2 | 0 |
| #380 | 6193596086 | a63d130 | v1 | no | 3 | 0 |
| #380 | 6193697277 | 32a4dca | v1 | no | 0 | 0 |
| #382 | 6198346902 | 77936f6 | v1 | no | 8 | 0 |
| #382 | 6199581404 | 56aaf11 | v1 | no | 1 | 0 |
| #382 | 6199680421 | 5738780 | v1 | no | 0 | 0 |
| #382 | 6200324459 | 4fa2092 | v1 | no | 3 | 0 |
| #383 | 6197139959 | 904f4bf | v1 | no | 7 | 0 |
| #383 | 6197179377 | b66da8a | v1 | no | 0 | 0 |
| #383 | 6199583392 | b76fc12 | v1 | no | 4 | 0 |
| #383 | 6199668960 | 8d99f0a | v1 | no | 9 | 0 |
| #383 | 6199963632 | ad301fd | v1 | no | 0 | 0 |
| #385 | 6197490566 | 99599aa | v1 | no | 8 | 0 |
| #385 | 6197613383 | 5e49fa1 | v1 | no | 0 | 0 |
| #385 | 6199593970 | e11d290 | v1 | no | 2 | 0 |
| #385 | 6199678532 | 47502ea | v1 | no | 5 | 0 |
| #385 | 6199970482 | ebd3576 | v1 | no | 1 | 0 |
| #386 | 6197498237 | ea6b72a | v1 | no | 2 | 0 |
| #386 | 6197611422 | bad7f3b | v1 | no | 0 | 0 |
| #386 | 6198286610 | 24c7c33 | v1 | no | 2 | 0 |
| #386 | 6198421430 | 770f08f | v1 | no | 1 | 0 |
| #386 | 6199594309 | 32ee8a6 | v1 | no | 1 | 0 |
| #386 | 6199683441 | c535a40 | v1 | no | 4 | 0 |
| #386 | 6199971199 | a533f6f | v1 | no | 2 | 0 |
| #386 | 6199996091 | 15e59db | v1 | no | 0 | 0 |
| #387 | 6198260739 | ed7f57d | v1 | no | 15 | 0 |
| #387 | 6198429197 | c5cde83 | v1 | no | 0 | 0 |
| #387 | 6198506584 | 79636de | v1 | no | 4 | 0 |
| #387 | 6198578058 | b4e1c75 | v1 | no | 0 | 0 |
| #387 | 6199595124 | e55f20d | v1 | no | 1 | 0 |
| #387 | 6199970261 | 7c2d398 | v1 | no | 0 | 0 |
| #387 | 6199997484 | c3300b3 | v1 | no | 0 | 0 |
| #387 | 6200332456 | 77c4b6b | v1 | no | 2 | 0 |
| #388 | 6198234359 | 7141440 | 1.24.0 (state) | yes | 1 | 3 |
| #388 | 6198556262 | 2b335c7 | 1.24.0 (state) | no | 4 | 0 |
| #388 | 6198667634 | 07ddb0e | 1.24.0 (state) | yes | 1 | 2 |
| #389 | 6201119070 | 6fc5041 | v1 | yes | 6 | 9 |
| #389 | 6201157430 | df3dc64 | v1 | yes | 0 | 2 |

## Labels per section (Haiku)

| Section | Findings | real-bug | real-minor | style | false | unsure | unlabelled |
| --- | --- | --- | --- | --- | --- | --- | --- |
| main | 234 | 15 | 49 | 72 | 3 | 95 | 0 |
| minor | 16 | 0 | 2 | 14 | 0 | 0 | 0 |

## Real bugs hidden under Probably minor

None.

## Sonnet re-read

24 findings sampled, 24 labelled by both readers, 2 disagreements (8.3%).

| Finding | Haiku | Sonnet |
| --- | --- | --- |
| #383 scripts/ranker-replay.ts:50 | false | real-minor |
| #383 docs/on-your-machine.md:103 | unsure | real-minor |
