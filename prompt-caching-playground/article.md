---
title: "2026-12-06: Are you caching things nobody will read?"
description: "My Notes from \"Don't Break the Cache: An Evaluation of Prompt Caching for Long-Horizon Agentic Tasks\""
published: false
series: "My Article and Paper Shelf"
tags: ai, agents, machinelearning, llm
cover_image: https://susheem-k.github.io/assets/posts/prompt-caching/cover.png
---

These are my notes from Lumer et al. (PwC), ["Don't Break the Cache: An Evaluation of Prompt Caching for Long-Horizon Agentic Tasks"](https://arxiv.org/abs/2601.06007) (arXiv:2601.06007v2, 31 Jan 2026). The paper starts from the observation that agents make many API calls with a context that keeps growing, and that the value of provider prompt caching for this kind of work had not been measured. It compares ways of deciding what gets cached, across OpenAI, Anthropic and Google, on a web research agent. The headline claim in its abstract: caching "reduces API costs by 41-80% and improves time to first token by 13-31%". It also says naive full-context caching can increase latency.

Here is the question I want to answer. An agent has a 10,000-token system prompt and calls a search tool again and again. On every call it sends everything so far. **Should it ask for all of it to be cached, or only the part that never changes?**

**The playground:** one HTML page, no install, no API key: [prompt-caching-playground](https://susheem-k.github.io/prompt-caching-playground/). You move the cache boundary and watch reads, writes and cost. It is a simulation, with its assumptions listed on the page.

**Where each statement comes from:** "the paper" means Lumer et al. "Docs" means provider or vLLM documentation, which I read on 5 December 2026 and which can change. "The simulation" means my playground. "My notes" means my own margin notes.

**Words used below**

- **KV cache:** the keys and values the model computes for every token it reads, kept so they are not computed again.
- **Prefill:** the model reading the prompt and building that KV cache.
- **Prefix:** the prompt from its first token up to some point.
- **Prompt caching:** a provider keeping the work done for a prefix and reusing it in a later API call.
- **Cache write / cache read:** storing a prefix / reusing a stored one. Reads are billed below the normal input price. Some models charge writes above it.
- **Cache miss:** the part of a prompt that found no stored match, so it is computed again.
- **Cache boundary (breakpoint):** the point up to which you want the prompt cached.
- **TTL (time to live):** how long a stored entry lasts.
- **TTFT (time to first token):** the wait from sending the request to receiving the first piece of the answer.

## The bookmarked binder

Picture someone who must read a binder from page one before answering each question. To save time they pencil notes in the margins. A note on page 40 depends on everything on pages 1 to 39.

- Add pages at the **back**, and every old note is still good. Read only the new pages.
- Change a line on **page 1**, and every note after it is invalidated. Start over.

The notes are the KV cache. In the models behind these APIs, a token **_attends_** only to the tokens before it, which is why appending is harmless and an early edit is not. I wrote about this in [how coding agents reuse KV states across turns](https://dev.to/susheem-k/how-coding-agents-like-cursor-quietly-cut-input-costs-by-reusing-kv-states-across-turns-and-what-49fe).

## Prefix matching

The paper states the rule plainly (Figure 5): a hit needs the prefix to match exactly. Matching is not about finding similar text somewhere in the prompt. It starts at the first token and stops at the first difference.

![Paper Figure 5: an exact prefix match is a cache hit; a change at the start is a miss](https://susheem-k.github.io/assets/posts/prompt-caching/paper-fig5-prefix-match.png)
*Figure 5 from [Lumer et al. (2026)](https://arxiv.org/abs/2601.06007v2), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). A matching prefix is reused; a difference in the first token loses everything. Rendered as an image from the arXiv HTML version; caption is mine.*

```plaintext
request 1:  [system prompt][question][tool call 1][result 1]
request 2:  [system prompt][question][tool call 1][result 1][tool call 2][result 2]
             <------------------ can be reused ------------->

request 2 with a new timestamp on line one:
            [timestamp!][system prompt][question] ...
             <- nothing can be reused
```

**Docs.** How you get a hit differs by provider.

- [Anthropic](https://platform.claude.com/docs/en/build-with-claude/prompt-caching): you opt in with `cache_control`, either once for the whole request or on chosen blocks, with up to 4 breakpoints. The prompt is ordered tools, system, messages. From each breakpoint it looks back at most 20 block positions for an earlier write.
- [OpenAI](https://developers.openai.com/api/docs/guides/prompt-caching): caching works without opting in. GPT-5.6 and later also let you place breakpoints explicitly.
- [Gemini](https://ai.google.dev/gemini-api/docs/caching): implicit caching is on by default for 2.5 and newer models, with no storage fee or write surcharge. Some models also offer explicit caches through a separate API.

The paper's background section describes the same split as of January 2026. In my notes I marked it with a **!**.

Every provider also has a minimum length. The paper's Table 4 lists 1,024 tokens for GPT-4o, GPT-5.2 and Claude Sonnet 4.5, and 4,096 for Gemini 2.5 Pro. Current docs differ by model (for example [512 for Claude Sonnet 5.5](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), 1,024 for GPT-5.6 and later, 4,096 for Gemini 3 and 4 models), so check the one you use.

## The four cache modes

**The paper.** The agent is built with Deep Agents and runs tasks from DeepResearch Bench, with a 10,000-token system prompt and a web search tool. The models are GPT-5.2, Claude Sonnet 4.5, Gemini 2.5 Pro and GPT-4o. Each model and mode gets 40 sessions, each on a different research question, after warm-up calls. The authors control the boundary with UUIDs, random IDs that never repeat, so nothing from a UUID onwards can match an earlier request.

| Mode | Where the UUIDs go | What it stands for |
|---|---|---|
| No cache (baseline) | start of the system prompt | nothing can be reused |
| Full context | nowhere | turn caching on and leave it alone |
| System prompt only | right after the system prompt | cache just the stable part |
| Exclude tool results | after the system prompt and after each tool result | keep tool results out of the cache |

If matching is strictly by prefix, the first UUID, the one after the system prompt, already ends what can be reused. The paper's own Figure 9 shows only the system prompt as cached in that mode. The authors say they needed the extra UUIDs because providers handle KV caching differently, and that explicit boundaries behave more predictably.

![Paper Figure 8: system prompt only caching, one UUID after the system prompt](https://susheem-k.github.io/assets/posts/prompt-caching/paper-fig8-system-only.png)
*Figure 8 from [Lumer et al. (2026)](https://arxiv.org/abs/2601.06007v2), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). System prompt only. Rendered as an image from the arXiv HTML version; caption is mine.*

![Paper Figure 9: exclude tool results caching, UUIDs after the system prompt and each tool result](https://susheem-k.github.io/assets/posts/prompt-caching/paper-fig9-exclude-tool-results.png)
*Figure 9 from [Lumer et al. (2026)](https://arxiv.org/abs/2601.06007v2), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Exclude tool results. In both, only the system prompt is drawn as cached. Rendered as an image from the arXiv HTML version; caption is mine.*

## One run, worked by hand

A made-up run, not the paper's. System prompt 10,000 tokens, question 200. Three tool calls, so four requests. Each tool call is 300 tokens of assistant message plus a 2,000-token result. Prices are the paper's Claude Sonnet 4.5 prices per million tokens: $3.00 input, $0.30 cache read, $3.75 cache write. Output is left out.

The four requests are 10,200, 12,500, 14,800 and 17,100 tokens long: 54,600 in total.

**No cache.** 54,600 x $3.00 per million = **$0.1638**.

**System prompt only.** Request 1 writes the 10,000-token system prompt. Requests 2 to 4 read it. Everything else is plain input.

```plaintext
request   read     write    plain    cost
1             0    10,000     200    $0.0381
2        10,000         0   2,500    $0.0105
3        10,000         0   4,800    $0.0174
4        10,000         0   7,100    $0.0243
total    30,000    10,000  14,600    $0.0903    (44.9% less than no cache)
```

**Full context.** The boundary follows the end of the conversation.

```plaintext
request   read     write    plain    cost
1             0    10,200       0    $0.0383
2        10,200     2,300       0    $0.0117
3        12,500     2,300       0    $0.0124
4        14,800     2,300       0    $0.0131
total    37,500    17,100       0    $0.0754    (54.0% less than no cache)
```

![Full context in the playground: everything but the newest turn is read from cache](https://susheem-k.github.io/assets/posts/prompt-caching/02-full-context.png)
*The simulation, full context, last request. Green is read, amber is written.*

**Two things to notice**

1. A write costs $0.75 per million more than plain input here, and one later read saves $2.70 per million. One reuse more than pays for it.
2. The 2,300 tokens written in request 4 are never read, because there is no request 5. A write pays off only if a later request reads it. The paper makes the same point in its discussion of tool calls.

In this toy run full context wins on cost. **That is not what the paper measured**, where the two were close and system prompt only was slightly ahead for GPT-5.2 and Claude. My simulation assumes that all history is appended unchanged and read back perfectly. It cannot reproduce provider behaviour, so treat it as a way to see the mechanics.

## Results

**The paper, Table 2.** Reduction against no cache, in percent, written as cost / TTFT. A negative number means slower.

| Model | Full context | System prompt only | Exclude tool results |
|---|---|---|---|
| GPT-5.2 | 79.3 / 9.5 | 81.4 / 10.5 | 79.6 / 13.0 |
| Claude Sonnet 4.5 | 77.8 / 21.8 | 78.5 / 22.9 | 78.1 / 20.9 |
| Gemini 2.5 Pro | 38.3 / 6.0 | 41.4 / 6.1 | 27.8 / -2.9 |
| GPT-4o | 47.8 / -8.8 | 45.9 / 30.9 | 46.8 / 28.1 |

![Table 2 as a chart: cost reduction and TTFT improvement by model and cache mode](https://susheem-k.github.io/assets/posts/prompt-caching/01-results.png)
*Redrawn from Table 2 of Lumer et al.*

- **Cost went down in every cell.** The authors attribute most of it to the large, stable system prompt, and note that history and tool calls were small next to it in their setup.
- **Latency is less tidy.** Full context made GPT-4o 8.8% slower, while the other two modes made it about 28-31% faster. Exclude tool results made Gemini 2.9% slower. Claude improved by 20.9-22.9% in all three.
- **The cheapest mode is not always the fastest.** On GPT-5.2, system prompt only saved the most money (81.4%), and exclude tool results had the best TTFT (13.0%).

Next to this table I wrote **"Why?"**. The paper's "likely explanation" for full context doing worse on latency is that it triggers cache writes for tool calls and results that add overhead. It does not isolate that cause in a separate experiment, and I did not find an explanation for Gemini's gap between modes.

### The headline numbers do not all agree

I checked the summary figures against the tables.

| Statement in the paper | TTFT | Cost |
|---|---|---|
| Abstract, introduction, conclusion | 13-31% | 41-80% |
| Section 4.1 | 6-31% | 41-80% |
| Table 1 (labelled best mode per model) | 6.1-30.9% | 41.4-79.6% |
| Figure 1 (labelled best mode per model) | 13.0-30.9% | 45.9-79.6% |

- **6-31% is the range that matches Table 1.** Its low end is Gemini's 6.1%. The 13-31% range matches Figure 1.
- **Figure 1 and Table 1 disagree on Gemini 2.5 Pro.** Figure 1 shows 52.2% cost and 13.1% TTFT. Table 1 shows 41.4% and 6.1%, and no mode in Table 2 gives the figure's pair. The other three models match. The figure looks the same in v1 and v2 of the paper. I use the tables above.
- **"Best mode" has no single definition.** For GPT-5.2 and GPT-4o, Table 1 lists the mode with the best TTFT, not the lowest cost.
- **The 41% floor is a best-mode number.** Across all modes the lowest cost saving is Gemini's 27.8%.

![Paper Figure 1: cost and TTFT reduction for the best cache mode of each model](https://susheem-k.github.io/assets/posts/prompt-caching/paper-fig1-summary.png)
*Figure 1 from [Lumer et al. (2026)](https://arxiv.org/abs/2601.06007v2), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Compare the Gemini 2.5 Pro bars with Table 1. The authors' image, unchanged; caption is mine.*

So a figure like "13-31% faster" needs its model and mode attached.

### Size matters

**The paper's ablation** varies the prompt size from 500 to 50,000 tokens and the number of tool calls from 3 to 50, on GPT-4o, GPT-5.2 and Claude Sonnet 4.5. At 50,000 tokens it reports cost savings of 89% (GPT-5.2), 88% (Claude) and 54% (GPT-4o). At 500 tokens, below the caching minimum, TTFT got 10-18% worse, which the authors put down to server variance. It also reports cost savings of 10-45% at small sizes, including 500, and I could not tell from the text how a prompt below the minimum saves money. Savings stayed fairly stable as tool calls increased.

## What breaks a cache

**The paper** names these:

- **Changing values in the system prompt:** timestamps, date strings, session IDs, user information. If you need them, put them at the end of the system prompt.
- **Changing tool definitions**, for instance when tools are discovered at run time through MCP. The authors suggest a fixed set of general-purpose functions, with new capabilities done through generated code.
- **Summarising or pruning old tool calls.** It rewrites history, so what was cached no longer matches.

**Docs** add settings that are easy to miss. On [OpenAI](https://developers.openai.com/api/docs/guides/prompt-caching) the list includes changing the model, the tools, the output format or the reasoning effort. On [Anthropic](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), changing tool definitions invalidates the whole cache, and some other settings invalidate parts of it. On [Gemini](https://ai.google.dev/gemini-api/docs/caching), reordering tools or changing the thinking level breaks the match.

"At the end of the system prompt" still needs care with explicit breakpoints. Anthropic's docs advise putting the breakpoint at the end of the static part, not on the block that varies.

**The simulation**, same four requests: put a changing value anywhere in the system prompt and leave one boundary at the end of the conversation. Every request writes everything and reads nothing: **$0.2047, 25% more than not caching at all**.

![A changing value at the start of the prompt: everything is written, nothing is read](https://susheem-k.github.io/assets/posts/prompt-caching/03-broken-cache.png)
*The simulation. The white marker is the changing value.*

## Misses and writes

One of my margin questions was: *what is the cache miss strategy?*

The unmatched part is computed again, as normal input. Whether it is then stored is a separate matter: it has to be long enough, and caching has to be set to write there.

What a write costs depends on the provider and model.

| | Write price | Read price | How long it lasts |
|---|---|---|---|
| Paper, Claude Sonnet 4.5 (Jan 2026) | 1.25x input | 0.1x | not given per provider |
| Paper, GPT-5.2 and GPT-4o | none listed | 0.1x and 0.5x | not given per provider |
| [Anthropic docs](https://platform.claude.com/docs/en/about-claude/pricing) | 1.25x for 5 minutes, 2x for 1 hour | 0.1x, lower on some newer models (0.05x on Sonnet 5.5) | 5 minutes by default, refreshed on use; 1 hour optional |
| [OpenAI docs](https://developers.openai.com/api/docs/pricing), GPT-5.6 and later | 1.25x for 30 minutes on the models I checked; a 12-hour option costs more | depends on model (0.05x on GPT-6.2 Sol) | 30 minutes by default |
| [OpenAI docs](https://developers.openai.com/api/docs/guides/prompt-caching), GPT-5.5 and earlier | no separate write price | depends on model | depends on model and settings |
| [Gemini docs](https://ai.google.dev/gemini-api/docs/caching), implicit | no write surcharge | 95% off on Gemini 4, up to 90% off on Gemini 3 and 2.5 | best effort, up to 24 hours in memory |

This has moved since the paper: its Table 3 lists no write price for OpenAI, and current OpenAI docs charge one on newer models. Overall, the paper puts TTLs between 5 minutes and 24 hours.

## Sharing across requests

My other question was: *how is cache sharing done in KV blocks?* The paper does not cover this. It also measures benefit inside one conversation at a time, not across sessions.

**Docs: vLLM**, an open-source serving engine, describes [its automatic prefix caching](https://docs.vllm.ai/en/latest/design/prefix_caching.html) like this:

- KV cache is held in fixed-size blocks, the idea from [PagedAttention](https://dev.to/susheem-k/2026-11-22-pagedattention-explained-from-scratch-50fd).
- Each full block is identified by a hash of its own tokens **and its parent's hash**, so a block only matches if everything before it matches too. Extra keys, such as a LoRA adapter or a cache salt, can be mixed in.
- Requests that match share the block, and a reference count tracks how many are using it.
- Blocks no one is using wait in a queue and the least recently used are evicted first.

That is vLLM's design. It tells you nothing certain about how a closed provider does it.

**Docs: who can share.** [Anthropic](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) never shares caches between organisations, and on its own API also separates workspaces. [OpenAI](https://developers.openai.com/api/docs/guides/prompt-caching) does not share across organisations or regional processing boundaries. [Gemini](https://ai.google.dev/gemini-api/docs/caching) keeps implicit entries within your project. The paper also points to research on timing side channels that can leak information about cached content.

**The simulation:** with system prompt only, a second session using the same system prompt reads it instead of writing it. Two of the four-request runs cost $0.1461, 55.4% less than without caching, against 44.9% for one.

## Routing

A stored prefix helps only if your next request reaches a machine that has it. The paper does not study this.

**Docs.** [OpenAI](https://developers.openai.com/api/docs/guides/prompt-caching) says cached state lives on individual machines. Routing depends on load and on a hash of the first tokens of the prompt, a `prompt_cache_key` can help on models before GPT-5.6, and traffic above 15 requests per minute can overflow to other machines. For self-hosting, the vLLM production stack has [prefix-aware routing](https://docs.vllm.ai/projects/production-stack/en/latest/use_cases/prefix-aware-routing.html), which sends requests that share a prefix to the same instance.

**The simulation:** spread the four requests over four machines in turn, system prompt only. Each machine writes the system prompt, nobody reads it, and the run costs **$0.1938, 18.3% more than not caching**. This is the worst case on purpose.

## So, all of it or only the stable part?

From the paper: cache what is stable and will be reused, keep changing values out of the system prompt or at its end, keep tool definitions fixed, and measure on your own workload. Its conclusion says that caching the system prompt while excluding dynamic tool results gives more consistent benefits than naive full-context caching. Its cost numbers for the three modes are close for GPT-5.2, Claude and GPT-4o, and further apart for Gemini.

## Try it yourself

Open the [playground](https://susheem-k.github.io/prompt-caching-playground/).

1. With the defaults, compare the table of four modes. Which two rows are identical, and why?
2. Set tool calls to 3. Check full context and system prompt only against the worked example.
3. At the default 10 tool calls, full context and system prompt only are far apart. Shrink the tool result to 100 tokens. What happens to the gap, and how does your history now compare with the system prompt? In the paper's setup the history was the smaller of the two.
4. In full context mode, tick the changing value and slide it to the start of the system prompt. What happens to reads, writes and the saving?
5. Choose full context and set tool calls to 0. Why is the saving negative?
6. Drag the boundary along the strip. Find a place where you pay for writes that are never read.
7. System prompt only, 4 machines, round robin. Then raise the sessions to 8. What recovers, and why?
8. Set the system prompt to 500 tokens in system prompt only mode. What gets cached?
9. Switch the price preset between Claude Sonnet 4.5 and GPT-5.2. How much of the difference between modes comes from the write price?

---

**A note on TokenOps, with my interest declared:** I build [TokenOps](https://github.com/theagentplane/tokenops) with Tisha Chawla. It is open-source (MIT) token governance for agents: one budget for a whole run, checked before every model call. One of its policies, [context compaction](https://github.com/theagentplane/tokenops/blob/main/docs/policies/context_compaction.md), acts when the input nears its ceiling: it moves changing values below the stable prefix, drops repeated tool outputs, and summarises filler while pinning the system prompt, constraints and live state. As the paper warns, rewriting history has a cache cost, so it is worth measuring on your own runs.

**Earlier in "My Article and Paper Shelf"**

- Part 1: [PagedAttention explained from scratch](https://dev.to/susheem-k/2026-11-22-pagedattention-explained-from-scratch-50fd)
- Part 2: [You don't need long context, or do you?](https://dev.to/susheem-k/2026-11-29-you-dont-need-long-context-or-do-you-29ke)
- Before the series: [How coding agents like Cursor quietly cut input costs by reusing KV states across turns](https://dev.to/susheem-k/how-coding-agents-like-cursor-quietly-cut-input-costs-by-reusing-kv-states-across-turns-and-what-49fe)
