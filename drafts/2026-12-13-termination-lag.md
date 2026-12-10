---
title: "2026-12-13: Do coding agents know when they are done?"
description: "My notes from \"Termination Lag: Coding Agents Solve Early but Stop Late\""
published: false
series: "My Article and Paper Shelf"
tags: ai, agents, llm, programming
---

These are my notes from Cim, Topcu and Kandemir (Penn State), ["Termination Lag: Coding Agents Solve Early but Stop Late"](https://arxiv.org/abs/2611.14960) (arXiv:2611.14960v1, 11 Nov 2026). The paper starts from a simple observation: a coding agent is usually scored on the final patch it submits, and that score says nothing about when the right patch first existed. So the authors record the patch after every step of a run and test each one afterwards. Their headline claim, from the abstract: in successful runs, "post-solution steps" account for "a median of 35–37% for Qwen3-Coder and 54–60% for Laguna-XS.2" on SWE-bench Verified and Multilingual.

Here is the question I want to answer. **When a coding agent has already written a correct fix, how many more steps does it take, what does it spend them on, and what can they cost it?**

**Where each statement comes from:** "the paper" means Cim et al., v1, which I read on 10 December 2026. "My margin questions" are questions I wrote while reading. Where the paper does not answer one, I say so. I did not run anything myself for this note, and there is no playground this week. I read the text, the tables and the three figures I reproduce below.

**Words used below**

- **Step:** one turn of the agent: the model's reasoning, the action it picks, and whatever the tool does in response.
- **Patch:** the difference between the repository as it is now and the task's starting commit.
- **Correct patch:** a patch that passes the benchmark's official tests. The agent never sees those tests.
- **Solved run:** a run whose patch is correct.
- **TTFCP (time to first correct patch):** the number of steps until a patch first passes the benchmark tests. Call that step F. TTFCP = F.
- **TL (termination lag):** the steps after that point. If the agent stops on its own at step S, TL = S − F.
- **NTL (normalized termination lag):** the share of the run that comes after the first correct patch: NTL = (S − F) / S. It lets you compare runs of different lengths.
- **Median:** the middle value of a list. Every table value below is a median unless I say otherwise, so I copy each number from the paper and do not work any of them out from the others.
- **SWE-bench:** a set of real GitHub issues in real repositories. The agent must produce a patch that fixes the issue. Verified has 500 tasks, Multilingual has 300 tasks in nine programming languages, and Pro has harder, longer ones.

## The exam with no answer key

Picture a student sitting an exam. They finish a question in the first ten minutes and write the right answer. Nobody has told them it is right, because there is no answer key in the room. So they spend the next forty minutes re-reading the question, trying a few numbers, and looking over their working. Usually the answer stays as it was. Now and then a late tweak turns a right answer into a wrong one, and that is the one that gets marked.

The paper measures the agent version of this. The benchmark tests are the answer key, and the agent does not have them. The analogy is mine, not the paper's.

## Two agents, one fix at step 10

The paper's introduction gives the example I keep coming back to: "two agents that apply the same correct edit at step 10." One submits the patch immediately. The other "executes 40 additional steps to rerun tests, inspect callers, and review its diff before halting." Both get identical credit.

Here is how the three measures read for them. The arithmetic is mine, and the paper gives no TL or NTL for this pair. I count the second agent as halting at step 50, which is 10 plus 40, and the first as halting at step 10.

| | F (TTFCP) | S (stop) | TL = S − F | NTL = (S − F) / S |
|---|---|---|---|---|
| Agent A | 10 | 10 | 0 | 0% |
| Agent B | 10 | 50 | 40 | 80% |

Same fix, same score, very different amounts of work. The paper's point is that the final score hides this.

## How a patch is recorded after every step

The agent is not told it is being watched. The paper's method (Section 3.5):

- A **logging proxy** sits between the agent and the model endpoint. After each step, before it forwards the next model request, it saves the current patch. The agent is waiting for its response at that moment.
- Each saved patch is the difference between the current repository and the task's base commit.
- The patch is built with a **temporary Git index**, so the agent's own working repository is left unchanged.
- After the run, every recorded patch is evaluated in an isolated container with the benchmark's official procedure. Identical patches are evaluated once.
- The agent gets no feedback from this evaluation, so measuring cannot change what it does next.

The earliest step whose patch passes is F.

## What was run

The paper uses OpenHands as its main agent framework for all five models, and also repeats one setting with mini-SWE-agent. Two closed models, Claude Haiku 5.5 and GPT-6 Luna, were run on Verified. Three open models were served with vLLM: Qwen3-Coder-30B-A3B and Laguna-XS.2 (the "core" settings, on Verified and Multilingual), and Seed-OSS-36B on Pro. Step budgets were 100 for the closed models and Qwen3-Coder, 250 for Laguna-XS.2 and 150 for Seed-OSS.

## Table 1: how long the lag is

Paper Table 1, core settings. Rows below "Solved" are medians over solved runs.

| | Qwen3-Coder, Verified | Qwen3-Coder, Multilingual | Laguna-XS.2, Verified | Laguna-XS.2, Multilingual |
|---|---|---|---|---|
| Solved (%) | 43.8 | 22.3 | 56.0 | 48.0 |
| TTFCP | 30 | 34 | 38 | 50 |
| Final step S | 48 | 54 | 95 | 108 |
| TL | 16 | 18 | 57 | 56 |
| NTL (%) | 35 | 37 | 60 | 54 |
| Context growth (%) | +30 | +28 | +78 | +55 |

The paper defines "context growth" as the relative increase in the model's input context, in tokens, from the first correct patch to the final step.

A note on reading it. These are medians, and the median of a difference is not the difference of two medians. For Qwen3-Coder on Verified, S minus TTFCP would be 18, but the table says TL is 16. I use the TL and NTL rows as printed.

![Paper Figure 1: for Qwen3-Coder-30B on SWE-bench Verified, the percentage of tasks with a first patch, a first correct patch and an agent self-termination by step. The shaded gap is labelled 16 steps and "wasted: 35% of each trajectory's steps (median)".](https://susheem-k.github.io/assets/posts/termination-lag/waste_qwen_verified.png)

*Figure 1 from Cim et al. (2026), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Qwen3-Coder-30B on SWE-bench Verified. The blue curve is the share of tasks that already have a correct patch by each step, and the orange curve is the share where the agent has already stopped. The shaded gap is the work after the fix. The image is the authors' own, unchanged, taken from the arXiv HTML version. The caption is mine.*

![Paper Figure 5: the same plot for Laguna-XS.2 on SWE-bench Verified. The gap is labelled 57 steps and "wasted: 60% of each trajectory's steps (median)".](https://susheem-k.github.io/assets/posts/termination-lag/waste_laguna_verified.png)

*Figure 5 from Cim et al. (2026), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The same plot for Laguna-XS.2 on Verified. The image is the authors' own, unchanged. The caption is mine.*

Other settings, from the text: Claude Haiku 5.5 on Verified has a median first-correct step of 9, a median TL of 10 steps and a median NTL of 54%. GPT-6 Luna has a median TL of 6 steps and a median NTL of 36%. With mini-SWE-agent (Qwen3-Coder, Verified) the median TL is 12 steps and the median NTL is 37%. The paper says the same pattern appears for Seed-OSS-36B on Pro, with the details in the appendix figures, which I did not read.

## Table 2: from the first patch to the first correct patch

Paper Table 2, for runs that reach a correct patch. "First patch" is the first step that edits the repository's source code. "Attempts" is the mean number of distinct patches up to and including the first correct one.

| | Qwen3-C., Verified | Qwen3-C., Multi. | Laguna-XS.2, Verified | Laguna-XS.2, Multi. | GPT-6 Luna, Verified | Seed-OSS, Pro |
|---|---|---|---|---|---|---|
| First patch (median step) | 30 | 34 | 36 | 45 | 9 | 17 |
| First correct patch (median step) | 30 | 34 | 38 | 51 | 9 | 26 |
| First patch already correct | 82% | 66% | 70% | 48% | 80% | 38% |
| Attempts until correct (mean) | 1.3 | 1.7 | 1.9 | 2.8 | 1.7 | 3.6 |

So the fix tends to arrive with the first edit. Across these settings the first edit is already correct in 38–82% of runs that reach a correct patch, and it takes 1.3–3.6 distinct patches on average.

## Table 3: where the extra steps go

Paper Table 3, top half. The share of the steps after the fix, by kind.

| | Qwen3-C., Verified | Qwen3-C., Multi. | Laguna-XS.2, Verified | Laguna-XS.2, Multi. | GPT-6 Luna, Verified | Seed-OSS, Pro |
|---|---|---|---|---|---|---|
| Verify | 63% | 62% | 59% | 48% | 55% | 50% |
| Explore | 21% | 15% | 29% | 29% | 22% | 22% |
| Edit the source again | 2% | 5% | 4% | 6% | 5% | 19% |
| Wrap-up | 6% | 7% | 6% | 9% | 12% | 7% |
| Think, other | 7% | 12% | 3% | 8% | 6% | 3% |

How the paper sorts the steps, by rules over the recorded tools and their arguments:

- **Verify:** running the repository's existing tests, writing and running extra test scripts, building the project.
- **Explore:** looking at files, searching the repository, examining changes with Git commands.
- **Edit the source again:** further changes to the implementation.
- **Wrap-up:** removing temporary files and submitting the final response.

Verification is the largest kind in every setting (48–63%), exploration is next (15–29%), and further source edits are rare (2–6%), except for Seed-OSS on Pro at 19%. Haiku is not in Tables 2 and 3, but it is in the paper's Figure 9 below.

![Paper Figure 9: stacked bars showing the share of actions after the first correct patch, by kind (verify, explore, edit the source again, wrap-up, think, other), for five settings including Claude Haiku 5.5 on Verified.](https://susheem-k.github.io/assets/posts/termination-lag/postcorrect_actions.png)

*Figure 9 from Cim et al. (2026), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Share of actions after the first correct patch, by kind, in solved runs. The image is the authors' own, unchanged. The caption is mine. It has five settings, including Haiku 5.5 on Verified, where verification is 66%. Two labels differ from Table 3 by a point: this figure shows 28% exploration for Laguna-XS.2 on Multilingual and the table shows 29%. I use the table elsewhere.*

## When the extra work breaks the fix

Paper Table 3, bottom half. What happens to the patch in runs that reach a correct patch, as a share of runs.

| | Qwen3-C., Verified | Qwen3-C., Multi. | Laguna-XS.2, Verified | Laguna-XS.2, Multi. | GPT-6 Luna, Verified | Seed-OSS, Pro |
|---|---|---|---|---|---|---|
| Stays correct to the end | 96% | 82% | 84% | 61% | 88% | 79% |
| Breaks, correct again | 3% | 10% | 11% | 31% | 8% | 17% |
| Breaks, run ends unsolved | 1% | 8% | 5% | 8% | 4% | 4% |

In 61–96% of these runs the patch stays correct to the end. In 1–8% a later edit breaks it and the run ends with an incorrect patch. In those cases, the paper says, stopping at the first correct patch "would have preserved benchmark success." A further group breaks the patch and then repairs it before the end: 11% of Laguna-XS.2 runs on Verified, 31% on Multilingual, and 17% of Seed-OSS runs on Pro.

## An oracle that stops at the first correct patch

To measure the possible saving, the paper imagines an **oracle** that stops every run at its first correct patch. Runs that never reach a correct patch are left as they are. Among solved runs, this would remove a median of:

- 35% of each trajectory's steps for Qwen3-Coder on Verified, and 37% on Multilingual,
- 60% for Laguna-XS.2 on Verified, and 54% on Multilingual,
- 54% for Claude Haiku 5.5 on Verified,

"while preserving every originally solved task." These are the same numbers as the NTL row, since the oracle removes exactly the steps after the first correct patch. The oracle knows when the benchmark tests pass, which a real agent does not. The paper presents it as a reference point, not as a method you could run.

## Limitations

From the paper's own limitations section:

- It covers three benchmarks, five models and two agent frameworks, with each task run once, and may not transfer to other settings.
- A few solved runs reach the step or context limit (1–4% per setting). They are counted at their final step.
- It measures execution in steps, which "approximates but does not directly measure computational cost."
- Step categories are assigned by rules over the recorded tools and their arguments.
- Seed-OSS on SWE-bench Pro solves few tasks, so its statistics rest on a small sample.

From my side, two things I could not check: I did not look at the figures, and I only read v1.

## My margin questions

These are mine. For each one I say what the paper states and where it is silent.

**1. What base is the 35–60% a share of?**

The paper says: it is the median NTL, (S − F) / S, taken over solved runs. S is the step at which the agent stops on its own, and F is the first correct patch. The four core medians are 35 and 37 for Qwen3-Coder (Verified, Multilingual) and 60 and 54 for Laguna-XS.2. So the base is the number of steps in a solved run, not tokens, not dollars, and not all runs. Runs that never reach a correct patch are not in it. Solve rates in the core settings run from 22.3% to 56.0% (Table 1), so for some settings that is a minority of tasks.

**2. Why not submit more often?**

The paper says: the agent cannot see the benchmark tests and "must rely on its own evidence to judge whether the patch is correct," so "some verification is necessary." It also says a practical stopping rule would have to decide "using only the evidence available during the run."

Not answered: why these agents stop when they do, whether prompts or training are behind it, and whether any stopping rule works. The paper tests no stopping rule. It cites other work on stopping early and on prompts that add extra verification, but I did not read those papers.

**3. How much of the verification was actually needed?**

Not answered. The paper says what verification is and how big a share it is (48–63% of steps after the fix). It does not judge which of those steps an agent needed in order to be confident. The oracle uses the hidden tests, so its saving is an upper bound and says nothing about how much checking was necessary. The 1–8% of runs that break a correct fix show that more work can cost something. They do not say how much of the checking was worth it.

**4. Is this a benchmark problem?**

The paper says: the gap shows up on all three SWE-bench datasets, in all five models, and in both agent frameworks it tried. It also says that "correct" is defined by the benchmark's tests, which the agent never sees.

Not answered: all the data is from SWE-bench-family tasks, and I found nothing outside them. Whether the same lag appears in everyday coding work, where there is no hidden test to define "correct", is not tested. The paper's own caution is that it may not transfer to other settings.

**5. What's the cost difference?**

The paper says: it counts steps. Its limitations say this "approximates but does not directly measure computational cost." Each extra step is another model call over a growing context, and Table 1 gives the growth: the input context grows by +30% and +28% (Qwen3-Coder) and +78% and +55% (Laguna-XS.2) between the first correct patch and the final step. The appendix Table 4 has whole-task medians for one setting (for OpenHands with Qwen3-Coder on Verified: 53 steps per task, 39.0K "uncached compute tokens" per task), but they are not split into before and after the fix.

Not answered: there are no prices and no dollar figures, and no cost for the steps after the fix. A step late in a run is not the same size as a step early in one, so 35% of steps is not 35% of the bill. I will not guess a number.

## Short version of what the paper found

- Correct patches show up early: the first source edit is already correct in 38–82% of runs that reach a correct patch.
- Agents keep going: a median of 35–60% of the steps in a solved run come after the first correct patch in the core settings.
- Most of those steps are verification and exploration, and in 1–8% of runs, continuing leaves the agent with a broken patch.

**A note on TokenOps, with my interest declared:** I build [TokenOps](https://github.com/theagentplane/tokenops) with Tisha Chawla. It is open-source (MIT) token governance for agents: one budget for a whole run, checked before every model call. I read this paper with that in mind, because a run that keeps going after the fix keeps spending. The paper does not evaluate TokenOps or budgets, and I have not tested anything on this question.

**Earlier in "My Article and Paper Shelf"**

- Part 1: [PagedAttention explained from scratch](https://dev.to/susheem-k/2026-11-22-pagedattention-explained-from-scratch-50fd)
- Part 2: [You don't need long context, or do you?](https://dev.to/susheem-k/2026-11-29-you-dont-need-long-context-or-do-you-29ke)
- Part 3: [Are you caching things nobody will read?](https://dev.to/susheem-k/2026-12-06-are-you-caching-things-nobody-will-read-3f46)
- Before the series: [How coding agents like Cursor quietly cut input costs by reusing KV states across turns](https://dev.to/susheem-k/how-coding-agents-like-cursor-quietly-cut-input-costs-by-reusing-kv-states-across-turns-and-what-49fe)

**The paper:** Cim, Topcu and Kandemir, "Termination Lag: Coding Agents Solve Early but Stop Late", arXiv:2611.14960v1. [Abstract](https://arxiv.org/abs/2611.14960) · [PDF](https://arxiv.org/pdf/2611.14960) · [HTML](https://arxiv.org/html/2611.14960)
