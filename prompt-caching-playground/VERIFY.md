# Number checks

Paper: arXiv:2601.06007v2 (PDF text and HTML). Provider docs read 5 December 2026.

## Paper

| Claim in the article | Where |
|---|---|
| 41-80% cost, 13-31% TTFT | abstract, section 1, section 7 |
| 6-31% TTFT | section 4.1 |
| mode table, 40 sessions, warm-up, 10,000-token system prompt | sections 3.1-3.3 |
| only the system prompt drawn as cached in "exclude tool results" | Figure 9 |
| results table | Table 2 |
| 6.1-30.9% TTFT, 41.4-79.6% cost | Table 1 |
| 52.2% / 13.1% Gemini; 13.0-30.9% TTFT, 45.9-79.6% cost | Figure 1 (read from the image in the arXiv HTML, v1 and v2) |
| prices | Table 3 |
| minimum lengths | Table 4 |
| ablation: 89 / 88 / 54%, 10-18% regression, 10-45% | sections 6.1-6.3 |
| what breaks a cache, TTL 5 min to 24 h | sections 5.1-5.3 |

## Figures copied from the paper

Lumer et al., arXiv:2601.06007v2, licensed CC BY 4.0 (stated on the abs and HTML pages, checked 5 December 2026).
`paper-fig1-summary.png` is the arXiv HTML file `figures/summary_bar_chart.png`, unchanged. `paper-fig5-*`, `paper-fig8-*` and `paper-fig9-*` are the inline drawings from the HTML version, rendered to PNG without their original captions.

## Inconsistencies found

1. TTFT floor: 13% (abstract, 1, 7) against 6% (4.1). Table 1 gives 6.1% for Gemini.
2. Figure 1 against Tables 1 and 2 for Gemini 2.5 Pro: figure 52.2% cost, 13.1% TTFT; Table 1 41.4%, 6.1%. No Table 2 mode has the figure's pair. Figure 1's values are the same in v1 and v2.
3. v1's abstract says 45-80% cost; v2 says 41-80%. v1's Tables 1 and 2 already show the same values as v2's.
4. Table 1 is labelled best mode; for GPT-5.2 and GPT-4o it lists the best-TTFT mode, not the best-cost one.
5. Section 4.1 says all experiments show significant improvements (p<0.05); Figure 1 gives no asterisk to Gemini's TTFT, and Table 2 has negative TTFT values.
6. Section 4.3 says strategy differences in cost are typically 2-4 points; Gemini spans 27.8-41.4.
7. Section 6.1 calls 500 tokens a control where caching cannot activate; 6.1 and 6.3 report 10-45% cost savings at small sizes including 500.
8. Abstract says "over 500" sessions; 4 models x 4 conditions x 40 would be 640 (arithmetic, not stated).

Items 5, 6 and 8 are not in the article.

## Simulation (`node check.mjs`)

$0.1638, $0.0903, $0.0754, the per-request table, $0.2047 (-25%), $0.1461 (55.4%), $0.1938 (-18.3%).
The per-request costs are the exact values rounded to four places.

## Docs (5 December 2026)

- https://platform.claude.com/docs/en/build-with-claude/prompt-caching
- https://platform.claude.com/docs/en/about-claude/pricing
- https://developers.openai.com/api/docs/guides/prompt-caching
- https://developers.openai.com/api/docs/pricing
- https://ai.google.dev/gemini-api/docs/caching (redirects to aistudio.google.com/docs/caching)
- https://docs.vllm.ai/en/latest/design/prefix_caching.html
- https://docs.vllm.ai/projects/production-stack/en/latest/use_cases/prefix-aware-routing.html

Checked on the page directly: OpenAI routing, overflow and read multipliers; Anthropic breakpoints, 20-block lookback, isolation and prices; Gemini implicit caching, discounts, minimums for Gemini 3/4. The rest comes from a fetched summary of the same pages: worth a look before publishing are the OpenAI write prices and TTLs, the 512 minimum for Sonnet 5.5, the invalidation lists and both vLLM pages.

Not used: Gemini 2.5 minimum and prices (not confirmed).
