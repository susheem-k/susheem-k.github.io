# Prompt caching playground

Companion to paper read #3: Lumer et al., "Don't Break the Cache" (arXiv:2601.06007v2).

| File | What it is |
|---|---|
| `index.html` | single-file, offline **simulation**: move cache boundaries and changing values, see reads, writes and input cost |
| `article.md` | dev.to draft (`published: false`) |
| `check.mjs` | tests the simulation and prints the numbers the article takes from it |
| `cover.html`, `render_images.mjs` | sources for the cover and article images in `../assets/posts/prompt-caching/` |
| `VERIFY.md` | where each number in the article comes from, and the paper's inconsistencies |

```bash
node check.mjs
```

The assumptions are listed at the bottom of the page. It measures no latency and does not reproduce the paper's results.

Live: https://susheem-k.github.io/prompt-caching-playground/
