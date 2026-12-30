# FrameBudget — AI Video GPU Planner

A free, dependency-free, offline-first planning calculator for creators renting cloud GPUs to generate video. Estimate your **first run** versus an existing **cached model**, compare two GPU offers, and see how long to retain stopped-machine disks before redownloading becomes cheaper.

## Why this exists

Long videos are normally assembled from multiple generated clips. An attractive GPU hourly price does not tell you how much a finished minute will actually cost: weight downloads, cold startup, failed takes, bandwidth and storage all add up. FrameBudget makes those assumptions editable and visible. It never buys/rents a GPU or calls a provider's API.

## Run it

Open `index.html` in a modern browser. The file is self-contained and needs no server, API key or package installation. It can also be hosted with GitHub Pages.

The independent calculation engine is provided as `core.mjs`. Run the tests with `node --test core.test.mjs` (Node 18+). The standalone app includes a bundled copy of that engine. If modifying a formula, update the standalone app and its tests together.

## How to use it

1. Enter finished runtime, clip length, a **measured** render time per clip and retry allowance.
2. Set your rate, model size, download bandwidth and startup/load duration.
3. Enter the **total hourly disk cost per worker** (not per GB), data-transfer fees and idle days.
4. All fee inputs are USD. Pick a display currency and manually enter the USD-to-display exchange-rate multiplier. Rates and conversions are user inputs, not live quotes.
5. Compare another offer or export a JSON plan for reproducible estimates.

The default scenario is an illustrative example, not a benchmark or provider quote. No private information or API credentials are collected or included. Inputs are stored locally in the browser; reset clears them to the sample.

## Formula and assumptions

- Clips = ceiling(finished duration / clip duration). Attempts add rounded-up extra takes.
- Active workers = min(requested workers, attempts). Rendering wall time = ceiling(attempts / active workers) × measured seconds per clip.
- Model download uses decimal units: gigabytes × 8,000 / megabits per second, with an adjustable overhead multiplier.
- All active workers are conservatively billed for the slowest batch; each requires a complete model copy. Startup and download happen in parallel across workers.
- Cold compute = active workers × (startup + download + render time) × hourly rental rate / 3,600.
- Warm compute omits download. Disk fees accrue both while rendering and while stopped if the provider charges them; the model-download transfer charge is separate.
- Keep-versus-redownload break-even = incremental cold-over-warm costs / combined hourly stopped disk charges. It does not value your time or account for a host becoming unavailable.
- Taxes, provider minimums, egress of finished footage, model availability and retries beyond the specified allowance are excluded; add these independently when comparing invoices.

## Contributing

Report problems and propose improvements with a small reproducible input set. Contributions to the estimate formulas should include tests. Potential contributions include accessible charts, additional currency formats, and a provider quote importer that preserves user control. Please don't submit API keys or personal billing details.

## License

MIT. The calculator provides estimates, not a promise of performance, availability or price.
