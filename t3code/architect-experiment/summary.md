# Architect experiment: scoring summary

Definitions as in the hunter experiment: hit = a `breaks` verdict naming the golden's cause; partial = same area, different cause; golden-judged-safe = safe or cannot_tell on the golden's mechanism; other = the rest. Per-verdict labels are in `scores.tsv`. Scored by reading, not by running; one scorer.

| | rep 1 | rep 2 |
| --- | --- | --- |
| verdicts | 34 | 30 |
| hits (cases) | 3: #29838, #25239, #16926 | 3: #29838, #17145, #16926 |
| partial | 2 cases (#27951 x2 verdicts, #17145) | 1 (#27951) |
| golden-judged-safe | 1: #14892 (cannot_tell) | 2: #14892 (cannot_tell), #16926 (safe) |
| alarms (breaks, other) | 5: 4 minor, 1 likely-real | 8: 7 minor, 1 unclear |
| likely-wrong alarms | 0 | 0 |

First reviewer caught only #21046 in both baseline runs. None of the architect hits is #21046, so all 3 hits per rep are new over the first reviewer (first reviewer + architect: 4 of 13 per rep). The architect never hit #21046 (it found only unrelated races in that function).

Comparison: hunter 2 of 13 per rep (#21046 already caught, #29838 new); best judge 3 of 13 with the reviewer's own catch (#21046, #25239, #29838).

Uncertain scoring:
- #16926 hits are lenient. The golden is an explicit restart_active to an ended run; the architect found steer_active callers without deliveryIntent (sendToThread, async user answer) hitting the same :4820 gate and :3963 throw after Stop. Same cause and code, different caller. Strict scoring gives rep1 2 hits and rep2 2 hits. The hunter scored the same rejection as judged-safe.
- #17145 rep2 is a hit only through the second branch of a race finding ("if queue promotion wins ... settle is refused and only logged"); its main thrust is the opposite outcome (settle cancels the queued wake-up). Strict scoring: partial.
- #14892 cannot_tell stays golden-judged-safe, as in the hunter experiment.
- Alarm classes are read from code in a few minutes each; the rep2 #14892 baseline-skip alarm was not verified (unclear).
