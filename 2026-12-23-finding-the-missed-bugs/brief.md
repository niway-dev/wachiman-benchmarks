# Brief: how would a reviewer find what ours missed?

You are consulted independently; another architect gets the same brief. Read-only: change no file, launch no agents, run no reviews.

Read, in this folder:
- numbers.md: facts about the run.
- missed-work.md: the 27 severe bugs missed in our Work set, with the checkout of each and what our own record said.
- engine/real-patrol-prompt.txt: the exact prompt of the main reader for one pull request.
- engine/prompt-v2.ts and engine/hunk-ledger-prompt.ts: where those rules come from. The whole engine is in
  ~/.cache/wachiman-bench-engines/27d3179c/src if you need it.

Do not open anything else under ~/.cache/wachiman-validation-bench: the other bugs are a held-out set. Only the checkouts named in
missed-work.md.

Open the code of at least 8 of the 27 bugs, and choose them across the loss reasons. For each, say what one instruction, piece of
context or extra step would have made a reviewer raise and report it, and check in the code that it would really lead there.

Then answer, with evidence from the pack or the code:
1. Should we improve the prompt? Quote the exact lines that cost us bugs, and give the replacement text.
2. Should we split the work more, less or differently (by files, by question, by model)?
3. Do we prioritise well: what gets read, what gets reported, at what severity?
4. Is there logic or information we do not pass to the model? Name it precisely, and how the engine would compute it.
5. How do we force a model not to ignore something: a claim it wrote down and never followed, or a risk it called safe without
   proof? Prefer checks the engine can enforce in code over requests in the prompt.
6. Rank at most 5 changes. For each: which of the 27 bugs it should recover (ids), expected cost, what it may damage (precision,
   money, time), and the smallest experiment that would prove it wrong.
7. Name what is not fixable by us and what in the pack looks misleading or wrongly concluded.

General rules only: a change that names one repository or one bug is worthless. Say what you verified and what you assume.
Answer in English, at most 1,200 words, result first.
