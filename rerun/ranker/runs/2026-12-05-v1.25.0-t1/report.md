# Ranker tier 1: v1.25.0

- Engine: v1.25.0, commit 718e7d649a76690cca894bef553ff5d431699567
- Shipped rule: `s < 5.1` (`MINOR_THRESHOLD` of this tag); `s = behaves + importance`; the rule runs per pull request over its eligible Consider findings
- Prompt nf1, model jev-1.14.0
- Scores: frozen with the data, no call made

Moved = findings the rule puts in "Probably minor". Hidden = labelled goldens among them (HC = High or Critical).

## martian-heldout

2670 findings, 939 goldens, 423 High or Critical goldens.

| Rule | Eligible | Moved | Goldens hidden | HC goldens hidden |
| --- | --- | --- | --- | --- |
| shipped s<5.1 | 1472 | 732 | 110 | 16 |
| s<4.1 | 1472 | 541 | 68 | 12 |
| s<5.1 | 1472 | 732 | 110 | 16 |
| imp<0.5 | 1472 | 126 | 20 | 2 |
| imp<1.0 | 1472 | 169 | 32 | 6 |
| imp<1.5 | 1472 | 510 | 72 | 12 |
| imp<2.0 | 1472 | 611 | 101 | 16 |
| imp<2.5 | 1472 | 780 | 135 | 21 |

## martian-first

730 findings, 214 goldens, 98 High or Critical goldens.

| Rule | Eligible | Moved | Goldens hidden | HC goldens hidden |
| --- | --- | --- | --- | --- |
| shipped s<5.1 | 416 | 220 | 28 | 3 |
| s<4.1 | 416 | 168 | 18 | 3 |
| s<5.1 | 416 | 220 | 28 | 3 |
| imp<0.5 | 416 | 54 | 8 | 2 |
| imp<1.0 | 416 | 63 | 10 | 2 |
| imp<1.5 | 416 | 154 | 17 | 3 |
| imp<2.0 | 416 | 183 | 27 | 4 |
| imp<2.5 | 416 | 225 | 33 | 5 |

## agent-orchestrator-second-set

189 findings, 78 goldens, no High or Critical goldens (HC n/a).

| Rule | Eligible | Moved | Goldens hidden | HC goldens hidden |
| --- | --- | --- | --- | --- |
| shipped s<5.1 | 148 | 76 | 2 | n/a |
| s<4.1 | 148 | 55 | 0 | n/a |
| s<5.1 | 148 | 76 | 2 | n/a |
| imp<0.5 | 148 | 19 | 0 | n/a |
| imp<1.0 | 148 | 20 | 0 | n/a |
| imp<1.5 | 148 | 56 | 0 | n/a |
| imp<2.0 | 148 | 61 | 0 | n/a |
| imp<2.5 | 148 | 76 | 3 | n/a |

## wachiman-real

201 findings, 4 goldens, no High or Critical goldens (HC n/a).

| Rule | Eligible | Moved | Goldens hidden | HC goldens hidden |
| --- | --- | --- | --- | --- |
| shipped s<5.1 | 170 | 152 | 0 | n/a |
| s<4.1 | 170 | 146 | 0 | n/a |
| s<5.1 | 170 | 152 | 0 | n/a |
| imp<0.5 | 170 | 125 | 0 | n/a |
| imp<1.0 | 170 | 131 | 0 | n/a |
| imp<1.5 | 170 | 146 | 0 | n/a |
| imp<2.0 | 170 | 150 | 0 | n/a |
| imp<2.5 | 170 | 154 | 0 | n/a |

Eligible Consider findings moved, per hand label (moved of eligible):

| Rule | real-bug | real-minor | style | false | unsure |
| --- | --- | --- | --- | --- | --- |
| shipped s<5.1 | 0 of 0 | 50 of 65 | 99 of 101 | 2 of 2 | 1 of 2 |
| s<4.1 | 0 of 0 | 45 of 65 | 98 of 101 | 2 of 2 | 1 of 2 |
| s<5.1 | 0 of 0 | 50 of 65 | 99 of 101 | 2 of 2 | 1 of 2 |
| imp<0.5 | 0 of 0 | 26 of 65 | 96 of 101 | 2 of 2 | 1 of 2 |
| imp<1.0 | 0 of 0 | 32 of 65 | 96 of 101 | 2 of 2 | 1 of 2 |
| imp<1.5 | 0 of 0 | 45 of 65 | 98 of 101 | 2 of 2 | 1 of 2 |
| imp<2.0 | 0 of 0 | 49 of 65 | 98 of 101 | 2 of 2 | 1 of 2 |
| imp<2.5 | 0 of 0 | 52 of 65 | 99 of 101 | 2 of 2 | 1 of 2 |

Labelled findings in the set, and how many of them are eligible: real-bug 0 of 4, real-minor 65 of 68, style 101 of 125, false 2 of 2, unsure 2 of 2.

## Inputs

| File | sha256 |
| --- | --- |
| data/sets.json | 84fb89160285876358c32783c03cc2a20bb89595c1878036d46f026c327c8699 |
| data/martian-heldout.jsonl | 4ac7e17869f10ddcc853948f55f374db83b61a1e75cc1c2ebf32c314ffbb5adf |
| data/martian-first.jsonl | 023c6e02169c540d402c79530df4ae30655a8c815cd0d540e35a37ea86ec86d0 |
| data/agent-orchestrator-second-set.jsonl | 943ee1da280dda7f9cd823731c2793e8a70179dbd07143a30b86995d142ae174 |
| data/wachiman-real.jsonl | 422a72090c25c87dee8c762a22b5de084dd466bdc238c152565bd8899d7fac95 |
