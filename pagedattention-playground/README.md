# PagedAttention scheduler playground

A single-file, offline playground for the scheduling side of PagedAttention (the vLLM paper, arXiv:2309.06180). No install, no build step, no dependencies, no network calls.

Several requests share one fixed amount of GPU memory for their KV cache, and are served first-come-first-served. The model shape is OPT-13B (40 layers, hidden size 5120, fp16), which is 819,200 bytes of KV cache per token.

## Controls

- **Mode:** *Paged* (blocks allocated on demand, the latest request swapped to CPU when memory is full) or *Contiguous reservation* (one slab of the maximum length per request, nothing swapped).
- **Requests** (4 to 8), **prompt tokens** (mean), **tokens generated** (mean) and **variance** (+/- %).
- **Reserved KV memory** (GiB, fixed), **block size** (4, 16 or 64, paged mode) and **max length per request** (contiguous mode).
- **Demo speed** (cycles per second), Start/Pause, Step one cycle, Run to end, Reset, New random requests, and memory presets.

## What you see

- Waste percentage now and averaged over the run.
- A scheduling timeline: one row per request, one column per cycle.
- Paged mode: the GPU block grid and the block table of every request. Contiguous mode: the reserved slabs and how full each is.
- An estimated GPU-work meter (2 x 13e9 FLOPs per token; ignores attention).
- An event log (admit, wait, swap out, swap in, finish).

## Run it

Live: https://susheem-k.github.io/pagedattention-playground/

Or open `index.html` in any modern browser.

## Files

- `index.html` is the whole playground.
- `test-playwright.mjs` drives every control in headless Chromium, asserts the outputs, and regenerates `images/`.
- `images/`: `01-paged-swap.png` (paged, tight memory, a swapped request), `02-contiguous.png` (contiguous, one slab at a time), `03-paged-roomy-finished.png` (paged, 2 GiB, finished run).

## Run the tests

```bash
npm i playwright && npx playwright install chromium
node test-playwright.mjs
```

If Playwright is installed elsewhere, set `PW_DIR` to that folder.

## What it does not model

It is a teaching model, not vLLM: no prefix caching, no recomputation, no copy-on-write, no real timings. A cycle is one decode step, not a unit of time. The spare-block rule for swapping a request back in is this simulator's own addition.

