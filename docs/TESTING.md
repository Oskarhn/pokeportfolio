# Testing Strategy

Written before implementation so that autonomous work has a target rather than a retrofit.

Two suites are **mandatory gates**: the financial suite and the authorization suite. A milestone
that touches money or ownership is not complete until both pass.

---

## 1. Layers

| Layer | Tool | Needs | Runs |
|---|---|---|---|
| Domain unit | Vitest | Nothing | Every commit, every push |
| Property | Vitest + fast-check | Nothing | Every commit |
| Database | Vitest + Supabase | Local Supabase (Docker) or a dev project | Before merge, before migration |
| Authorization | Vitest, two authenticated clients | Same | Before merge |
| Component | Vitest + Testing Library | jsdom | Every commit |
| E2E | Playwright | Running app + seeded dev database | Before milestone completion |

**Compilation is not evidence.** A feature is complete when its behaviour has been exercised,
not when TypeScript accepts it.

**M15 scanner suites (in `pnpm test`).** The scanner adds infrastructure-free Vitest coverage
alongside the existing domain/data/ui splits: pure geometry/ROI/preprocessing math
(`tests/ui/scanner-guide-geometry.test.ts`, `scanner-roi.test.ts`), the OCR pipeline against a
fake engine + canvas pool (`scanner-analyze.test.ts`), controller-level matcher/acquisition
integration with mocked data boundaries (`scanner-controller.test.ts`), session-defaults
scoping and identity-boundary clearing (`scanner-session.test.ts`), and a static network-
privacy audit over every scanner module (`scanner-network-audit.test.ts` — no Supabase/fetch/
TCGdex/logging surface, tesseract.js dynamically imported in exactly one engine file). Two
deliberate boundaries: REAL Tesseract execution is a manual smoke, not CI —
`node scripts/scanner-ocr-smoke.mjs` runs the pinned engine against the committed synthetic
fixtures (non-copyrighted programmatic renders under `tests/fixtures/scanner/`; regenerate via
`scripts/generate-scanner-fixture.mjs`) — because deterministic OCR output is too environment-
sensitive for required CI. And signed-in scanner UI on real iPhone hardware remains the §8
owner gate; Chromium E2E covers the session-guarded `/scan` route only.

**M15b visual recognition (P76, D-097, in `pnpm test`).** `tests/data/visual-index.test.ts`
(decode/search/quantization-bound/duplicate-id/corruption rejection — pure, no I/O),
`tests/domain/scanner/perceptual-hash.test.ts` (dHash math), `tests/domain/scanner/
visual-hybrid.test.ts` (OCR-absent-visual-present shortlisting, agreement/disagreement scoring,
near-equal ambiguity, same-art surfacing, no-auto-add, backward compatibility with the pre-P76
text-only call shape), and extensions to `tests/ui/scanner-network-audit.test.ts` (recursive over
the new `visual/` subdirectory; the visual worker's `fetch()` calls are the one exception to the
"no fetch in scanner code" rule, itself asserted same-origin-literal-only) and `tests/config/
security-headers.test.ts` (the `visual-v1` runtime-cache rule, and the precache-exclusion glob
for both the OCR tree and the visual-worker's own Vite-emitted chunk). A REAL model smoke (not
mocked) ran this session against real TCGdex images before the full benchmark, per the same
"real execution over reading the source" discipline as Tesseract's smoke test above — see D-097.

**M15b index-generation repair (P77, D-097 addendum, in `pnpm test`).**
`tests/domain/scanner/index-pagination.test.ts` (PAG1–PAG8: full-catalog multi-page fetch beyond
the 1000-row PostgREST cap, exact-boundary termination, deterministic ordering, cross-page
duplicate rejection, page-level query error propagation, exact-count mismatch rejection, a
pathological-loop guard), `tests/domain/scanner/checkpoint-identity.test.ts` (CP1–CP7: local vs.
hosted / hosted-A vs. hosted-B / model-revision / embedding-dimension identity mismatches all
invalidate a checkpoint, packing drops a stale id not in the current canonical fetch, a same-config
restart resumes, the 1224/1000 historical shape is structurally rejected by packing alone),
`tests/domain/scanner/index-coverage.test.ts` (the shared coverage-invariant assertion the
generator/verifier/runtime worker all now share), and `tests/ui/scanner-diagnostics-format.test.ts`
(the `/scan?scannerDebug=1` panel's plain-text "Copy diagnostics" output — every field present,
honest placeholders for null/empty values, never anything resembling a secret field name).

**M15b visual-runtime initialization repair (P78, D-097 addendum, in `pnpm test`).**
`tests/domain/scanner/visual-backend-selection.test.ts` (R2–R9: auto tries WebGPU first and uses
it on success; a successful WebGPU load never also triggers WASM; WebGPU unavailable falls
straight to WASM; a WebGPU init failure retries on WASM and can still succeed; a WASM failure
after WebGPU absence is a final attributable failure; both backends failing retains BOTH error
reasons, never just the last one; `force wasm` never even probes for a WebGPU adapter; `force
webgpu` failing — either by init error or no adapter — never silently substitutes WASM; an
invalid `?visualBackend=` value normalizes to `auto`), `tests/ui/scanner-visual-client.test.ts`
(R10–R13 against a fake `Worker` global: a processor-load failure is distinguishable from a
model-load failure; an index-load failure is distinguishable from a model-load failure with the
model still reporting ready; a full success reports the actual backend/card count, not a
placeholder; a worker crash's `error` event surfaces a safe message/filename/lineno reason, never
a secret), and an extension to `tests/ui/scanner-controller.test.ts` (R1: the worker's
`unavailableReason` now survives into `VISUAL_ERROR` when `analyzeVisualSafely` never throws —
exactly how a model-init failure behaves — reproducing the actual real-device bug this session
found; a real `analyzeVisualSafely` exception still takes precedence when both exist). Two new
real-world-scale cases in `tests/domain/scanner/index-coverage.test.ts` (R14/R15: the owner's real
19,501/20,946 hosted rebuild is accepted; an impossible-coverage manifest at the same scale is
still rejected). `tests/config/security-headers.test.ts` and
`scripts/verify-scanner-platform-build.mjs`/`scripts/deployment-check.mjs` now assert `blob:` IS
present in `script-src` (previously asserted absent) with the reasoning inline.

A real-browser smoke (not part of automated CI — Chromium via the Browser pane, against the
actual production `dist/` build with the actual generated `_headers`) proved model
load→embed→search end to end for all three backend modes (`auto`, forced `wasm`, forced
`webgpu`), each returning real candidates from the real 19,501-card hosted index, with
`crossOriginIsolated=false` throughout — see D-097's P78 addendum for the exact reproduction.

**M15b recognition-quality repair (P79, D-097 addendum, in `pnpm test`).** A confirmed real-iPhone
diagnostic (model loaded, embedding created, index searched — every candidate LOW-tier and wrong)
shifted the gate from "does the runtime work" to "is the crop/preprocessing good enough."
`tests/domain/scanner/rectify.ts`'s own suite (`tests/domain/scanner/rectify.test.ts`) pins the new
pure card-rectification math directly: greyscale conversion agrees with roi.ts's own weighting;
bilinear quadrilateral warping is exact at the corners and uniform across a solid-color region for
both axis-aligned and genuinely skewed quads; edge detection finds a card boundary sitting inside
an over-generous nominal rect and a genuinely tilted one, returns null over a uniform image with no
real edge (never a first-position-wins guess) and rejects a nonsense sliver rect; composed
`rectifyCard` falls back to a plain crop+resize (pixel-equivalent, same code path) on detection
failure and never throws on a degenerate input. `tests/ui/scanner-rectify-capture.test.ts` pins the
canvas-glue's pure geometry decisions (expansion-with-clamping, never-upscale working scale,
cardRect-to-working-space mapping, the detection-margin floor for zero-expansion inputs like file
uploads) and the graceful-fallback contract when `createImageBitmap` is unavailable. Extended
`tests/ui/scanner-camera.test.ts` pins the new resolution hint on `getUserMedia` (`{ideal: 1920}`
on both width and height, never `exact`/`min` — a capped device must still open) — traced from the
real diagnostic's `CAPTURE_CROP_DIMENSIONS=252x352`, which the guide-geometry math reproduces
almost exactly against a plausible ~480×640 unconstrained-default video track. A new debug-mode
suite in `tests/ui/scanner-controller.test.ts` pins the widened debug-only visual shortlist (50 vs
production's 30), the up-to-20 `topVisualCandidatesExtended` list populated ONLY in debug mode, the
memory-only debug image object URLs (`getLastDebugImages`) being revoked on the next scan and on
`dispose()`, and that NONE of this debug collection happens outside `?scannerDebug=1` (privacy and
performance floor in one assertion). `tests/ui/scanner-diagnostics-format.test.ts` gained the new
`CAPTURE_FRAME_DIMENSIONS`/`RECTIFICATION_USED`/`TOP_20_VISUAL_CANDIDATES` lines.

**M15b exact-card matching (P80, D-097 addendum, in `pnpm test`).** Real-device misses on Mega
Chandelure ex (absent from the top-20 visual candidates) and Shieldon (present at raw rank 6, never
shown) shifted the gate to exact-card matching. `tests/ui/scanner-roi.test.ts` gained a describe
block pinning `NAME_ROI_CANDIDATES`/`NUMBER_ROI_CANDIDATES` (unique ids, every fraction rect stays
inside the card, both a modern bottom-left and a vintage bottom-right number layout are present).
`tests/ui/scanner-analyze.test.ts` gained: the P80 "falls through to the modern/vintage candidate
by score/parseability" pair (R1/R2), the full-frame-fallback test rewritten for the new
2-candidates-per-field call topology (R3 — every candidate for both fields exhausted before the
fallback runs), and a pure-function describe block for `scoreNameRoiCandidate`/
`scoreNumberRoiCandidate`/`isNameRoiConfident`/`isNumberRoiConfident`/`looksLikeCollectorNumberText`
— including the specific regression case that caught a real bug while building this (a long OCR
string with a stray digit run structurally parsing as a printed id; the length guard closes it).
`tests/ui/scanner-controller.test.ts` gained a new describe block (R4/R5) proving candidate
expansion actually fires for a flat/tied ranking (9 identically-scored candidates → 8 shown, a
6th-ranked card becomes selectable) and does NOT fire for a clearly-settled HIGH-tier match even
with many extra low-scoring candidates in the pool. `tests/domain/scanner/photometric.test.ts`
(new file) pins the photometric-normalization utility directly: deterministic, a flat image is
returned unchanged, a narrow luma histogram stretches toward the full range, alpha is preserved
exactly, and the bounded desaturation term actually reduces channel spread (full desaturation
collapses R=G=B; zero desaturation keeps the spread).

**M15b iPhone cold-start repair (P81, D-098, in `pnpm test`).** Real-device evidence shifted the
gate from recognition quality to cold-start latency/reliability (106–388s, one 6–7-minute scan with
no usable result). `tests/ui/scanner-phase-timing.test.ts` (new file) covers the pure classification
logic behind the new per-phase instrumentation: `classifyVisualAssetUrl` (every known asset path,
absolute vs. relative URLs, query strings, an honest "other" fallback), `summarizeFetchLog`
(per-phase sums, a phase fetched twice, a null-bytes response), `nonNetworkRemainder` (floors at 0
under timer jitter) and `estimateAssetCacheStatus` (unknown/likely-cache/likely-network from a
bytes-per-ms ratio). `tests/ui/scanner-visual-client.test.ts` gained a new describe block: prewarm()/
ensureReady() share one in-flight/settled init and construct at most one Worker even under
concurrent calls (P81-1/P81-6), prewarm() resolves independently of any capture (P81-2), a ready
message's `phaseTimings` are relayed verbatim through `getDiagnosticsSnapshot()` (P81-9), and
FIRST_EMBED_MS reports only the first successful `analyze()` round trip. `tests/ui/
scanner-controller.test.ts` gained a P81 describe block: prewarm() is idempotent and callable
without any capture; OCR prewarm is staggered behind visual prewarm; a capture that starts before
the visual channel is ready degrades to OCR-only after the 8-second bound instead of hanging on a
cold model load (the direct regression test for the 6–7-minute real-device report); a capture that
starts after the channel is already warm is awaited normally with no bound applied; dispose()
releases the visual client alongside the OCR engine/canvases. `tests/ui/
scanner-diagnostics-format.test.ts` gained cases for the new debug-panel lines (prewarm state,
OCR_PREPARE_MS, FIRST_EMBED_MS, ASSET_CACHE_STATUS, the full VISUAL_PHASE_TIMINGS block) and their
honest-placeholder forms when nothing has run yet. `scripts/verify-scanner-platform-build.mjs`
gained a check that a real production build's `dist/_headers` carries the new long-lived immutable
Cache-Control block for `/scanner-assets/*`.

**Real-browser cold-start benchmark (`scripts/scanner-visual-benchmark/browser-cold-start.mjs`,
P81 §16, NOT part of `pnpm test` or CI — same exclusion reasoning as the other visual
benchmarks).** `pnpm scanner:visual:benchmark:cold-start` starts its own `vite preview` instance and
drives Chromium AND WebKit (via `@playwright/test`) against the ACTUAL built `visual-worker-*.js`
production chunk — no mocks — measuring cold (fresh context, HTTP cache disabled) vs. warm (same
context, reloaded) init, per-phase timings and first/second embed latency. Explicitly labeled
DESKTOP/localhost throughout its own output and this doc: it isolates compile/instantiate/decode
cost from network transfer under reproducible local conditions, and cannot itself prove a real
iPhone number — see SCANNER_RESEARCH.md §7d and `ai_outputs/Claude_outputs/output_81.txt` for what
it did and did not establish.

**Photometric-normalization experiment (`scripts/scanner-visual-benchmark/
run-photometric-experiment.ts`, P80 §5, NOT part of `pnpm test` or CI — same exclusion reasoning as
the other visual benchmarks).** `pnpm scanner:visual:benchmark:photometric` reuses the SAME cached
240-card corpus and real `rectify.ts`/`embed.mjs` pipeline as the P79 hard benchmark, comparing
plain-rectified vs. rectified-then-photometric-normalized embeddings on the geometry-only
`tilted-offcenter` profile (a non-regression check, since that profile is already near-ceiling).
Result and its honest limitation (the corpus cannot ground-truth-test the real foil/style-confusion
hypothesis at full 19,501-card index scale): SCANNER_RESEARCH.md §7c,
`ai_outputs/Claude_outputs/output_80.txt`.

**Lightweight-hash benchmark (`scripts/scanner-visual-benchmark/run-hash-benchmark.ts`, P82 §10, NOT
part of `pnpm test` or CI — same exclusion reasoning as the other visual benchmarks).**
`pnpm scanner:visual:benchmark:hash` runs dHash AND a newly-implemented DCT-based pHash through the
SAME hard, off-center/tilted corpus (and the SAME real `rectify.ts` pipeline) the P79 hard benchmark
uses — re-testing P76's original 86.7% TOP1 dHash figure, which came from an easy, already-tight-
crop corpus, against realistic capture noise. Result: dHash 5.0%/pHash 23.3%/combined 18.8% TOP1,
and same-card vs. different-card similarity distributions that overlap almost completely — an
evidence-gated REJECTION of wiring hash similarity into production scoring (D-099,
SCANNER_RESEARCH.md §7e). The hash functions themselves (`computePHash`,
`tests/domain/scanner/perceptual-hash.test.ts`) remain unit-tested, unused domain tooling.

**Harder visual benchmark (`scripts/scanner-visual-benchmark/run-hard-benchmark.ts`, P79 §7, NOT
part of `pnpm test` or CI — same exclusion reasoning as the P76 harness below).**
`pnpm scanner:visual:benchmark:hard` composes a genuinely harder query than the P76 benchmark's
resize/rotate/blur-in-place profiles: the clean reference card is tilted, sheared and placed
OFF-CENTER on a larger background canvas (`lib/hard-augment.mjs`), so a query actually needs
cropping/rectification before it resembles the tight reference images the index was built from —
the exact gap the real-device diagnostic exposed and the P76 corpus structurally could not
exercise. Compares simple-crop / tightened-crop / the REAL `rectify.ts` detect+warp pipeline /
rectified+OCR+rerank (the same real domain matcher) against the same real production embedding
code. Report and full interpretation: `ai_outputs/Claude_outputs/output_79.txt`.

**Visual benchmark harness (`scripts/scanner-visual-benchmark/`, NOT part of `pnpm test` or
CI).** `pnpm scanner:visual:benchmark` — downloads a real, diverse TCGdex reference corpus,
applies deterministic synthetic camera-distortion augmentations, and compares OCR-first/
perceptual-hash/visual-embedding/hybrid recognition using the real production domain matcher.
Excluded from CI deliberately: it needs live network access (TCGdex image downloads, a
Hugging Face model fetch on first run) and takes minutes, not seconds — the same category as
`remote-security-check.mjs`. `pnpm scanner:index:build` / `pnpm scanner:index:verify` are the
offline index-generation/verification pair (D-097); `build` needs `SUPABASE_URL`/
`SUPABASE_SERVICE_ROLE_KEY` (never `.env.local`, same posture as `portfolio-perf-benchmark.mjs`).

**OCR benchmark harness (`scripts/scanner-ocr-benchmark/`, P85 §7f, NOT part of `pnpm test` or
CI — same exclusion reasoning as the visual benchmarks above: live TCGdex network access, minutes
not seconds).** Two entrypoints, no DINOv2/embedding dependency at all: `pnpm
scanner:ocr:benchmark:psm-forensics` runs a bounded Tesseract PSM × preprocess grid search on a
representative subset to find the winning configuration per field rather than assume one (result:
the pre-existing PSM 7 default was already correct — see SCANNER_RESEARCH.md §7f);
`pnpm scanner:ocr:benchmark:recognition` runs the REAL production adaptive-ROI pipeline functions
(the exact exports `analyze.ts` calls) against a diverse, proportionally-sampled real corpus with
9 realistic perturbation profiles per card, reporting BASELINE (P82/P83) vs. NEW (P85's bounded
multi-line collector-number recovery pass) side by side. `pnpm scanner:name-lexicon:build`
generates the fuzzy-name lexicon (`src/domain/scanner/name-lexicon.ts`) from either the real
catalog (`SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY`) or, absent credentials, this benchmark's own
corpus as an honestly-labeled demo substitute.

**M15 scanner idempotency (`tests/db/m15_scanner_idempotency.test.ts`, in `pnpm test:db`).**
21 cases (I1–I21) against real Postgres pin D-096's per-item idempotency key on
`add_card_acquisition`: sequential and concurrent replay (including a forced-overlap race for
both known- and unknown-cost paths), response-loss late replay, cross-user key independence,
different-key-same-holding, every material-mismatch dimension (identity, quantity, condition,
origin, cost, date, storage) rejected as `idempotency-key-reuse`, a voided lot's key rejected
rather than resurrecting inventory, NULL-key legacy behaviour unchanged, reset-then-reuse, and
the manual-card/card-variant/sealed-product/manual-valuation paths. This suite exists
specifically because the design had been reviewed multiple times on paper before it ever ran
against a real database — see PROJECT_JOURNAL.md 2026-08-26 ("P75: a PL/pgSQL record-null trap
silently disabled an idempotency check that every review had approved") for what that first real
run actually found.

---

## 2. Financial suite — mandatory

Lives in `tests/financial/`. Pure functions from `src/domain/`. No database, no mocks, no
network. This is the suite that must be trustworthy above all others.

### 2.1 Worked examples as fixtures

Every example in [FINANCIAL_MODEL.md](FINANCIAL_MODEL.md) §8 becomes a test with the same
identifier, asserting every metric in its table:

| Test | Covers |
|---|---|
| `E1` | Single purchase, unrealized result |
| `E2` | Three lots, one sold, specific-lot selection, `TTEP = URC + RRC` when all lots are costed |
| `E3` | Mixed receipt, pro-rata shipping allocation, `GPO = CS + HS` |
| `E4` | Opening a sealed product; collectible spend unchanged; pulls with `NULL` basis |
| `E5` | Selling a pull; proceeds not counted as profit; opening return |
| `E6` | Grading costs as lot adjustments; manual valuation; grading delta |
| `E7` | Partial sale from a multi-unit lot; frozen `cost_basis_at_sale` |
| `E8` | Manual valuation replacing a missing provider price |
| `E9` | Stale price retained and flagged; never zeroed |
| `E10` | Foreign-currency purchase with frozen NOK conversion |
| `E11` | Pre-tracking card: `unknown` cost state; sold later shows proceeds and result **—** |
| `E12` | Gift: `not_paid` state; sold later shows proceeds, not profit |
| `E13` | Provisional opening purchase, then reconciliation — spend counted exactly once |
| `E14` | Trade: cash legs counted, item legs produce no realized result |
| `E15` | Collection with unpriced cards: excluded from value, counted in `UHC`, retained in card count |

If a formula changes, the document and these tests change together. A test that no longer matches
the document is a documentation bug, not a test to be adjusted quietly.

### 2.2 Invariants

One test per entry in the FINANCIAL_MODEL invariant register:

| ID | Assertion |
|---|---|
| M1 | No code path writes `0` where `NULL` is meant |
| M2 | `unit_cost_basis_minor IS NOT NULL` iff `cost_basis_state = 'known'`, over every origin |
| F1 | `GPO = CS + HS` over randomised purchase sets |
| F2 | Buyer-paid shipping only offsets seller cost |
| F3 | `CMV = ACMV + UMV` |
| F4 | **A price update never mutates a cost-basis column.** Apply a full price refresh over a seeded portfolio; assert every cost basis byte-identical. |
| F5 | `RRC + PUD = NSP − Σ cost_basis_at_sale` |
| F6 | Allocations sum exactly to the total (property test, §2.3) |
| F7 | Every lot cost adjustment references a purchase line |
| F8 | No aggregate sums opening return with `TTEP` (static check plus review) |
| F9 | Simulated provider outage: values retained, states age, nothing reaches zero |
| F10 | A graded holding with no manual valuation resolves to `missing`, never to a raw price |
| F11 | Recomputing after an FX change leaves historical NOK amounts unchanged |
| F12 | An opening never has two live cost sources; reconciliation does not double-count spend |
| F13 | No trade produces a realized P/L figure |
| F14 | A holding with no resolvable value is excluded from `CMV` and counted, never zeroed |
| F15 | Every purchase line's attributable cost is `>= 0` and the lines sum to the receipt total, over generated receipts whose discount reaches into shipping/customs (`tests/financial/purchase-charge-allocation.test.ts`, SQL parity in `tests/db/p144_financial_boundary.test.ts`); a discount above the whole receipt is refused |
| F16 | A completed event's date outside `[1996-10-20, UTC today + 1]` is refused by every writer, at both edges, under every session timezone, without making a pre-contract row un-updatable (`tests/db/p144_financial_boundary.test.ts`) |

### 2.4 All-card tracking

The requirement that every physical card is trackable creates a class of case that a
valuable-cards-only model would never hit.

| Test | Assertion |
|---|---|
| Basic Energy | Can be found in the catalog, added, and appears in the collection as an ordinary card |
| Card with no market price | Can be added; excluded from `CMV`; counted in `UHC`; still counted as a physical card |
| Provider price of genuinely 0.00 | Stored and used as zero with `price_state = 'fresh'` — **not** conflated with a missing price |
| 80 identical energies | One holding, quantity 80, **one** price-snapshot row per day (D-019) |
| Physical vs unique count | Both computed; 80 energies contribute 80 to one and 1 to the other |
| Low-value filter | Matches on current resolved value; updates when the price moves; never materialised as membership |
| Low value vs no price | A card with no price never appears in the low-value filter |
| Hidden low-value cards | Still counted in totals and still contributing value; hiding is display-only |

### 2.5 Cost-basis states

| Test | Assertion |
|---|---|
| Purchased, cost known | `known`; contributes to `DCB` and `URC` |
| Purchased, cost explicitly unknown | `unknown`; no amount stored; contributes to `UMV` and `ULC` |
| Pulled | `unallocated_opening`; no cost field rendered; no per-card ROI available |
| Gifted | `not_paid`; distinct from `unknown` in both storage and UI copy |
| Traded in | `trade_in`; contributes to `UMV` |
| Sold with unknown basis | Result is `NULL`, rendered **—**; contributes to `PUD`, not `RRC` |
| Sort by result | Unknown-basis rows group separately; never sort as infinite profit |

### 2.6 Organisation and settings

| Test | Assertion |
|---|---|
| Collection membership | Adding or removing changes no financial figure |
| Delete a collection | Membership rows removed; every holding intact (C1) |
| Multi-membership | One holding in three collections behaves correctly in each |
| Grid density | Default 2; settable 1–4; persists across sessions |
| Per-user settings | Two users have independent density, threshold and theme |
| Threshold change | Low-value filter results change immediately; no data is rewritten |

### 2.3 Property tests

The allocator is the highest-risk pure function in the system — it runs on every purchase and
every sale, and an off-by-one øre compounds silently.

```
∀ total ≥ 0, ∀ weights (non-empty, non-negative):
  Σ allocate(total, weights) === total          // exact, no drift
  allocate is deterministic for identical input
  every allocated part ≥ 0
  weights of 0 receive 0 unless total must be distributed to them
  a single weight receives the entire total
```

Also property-tested: minor-unit conversion round-trips; `quantity_remaining` never goes
negative under arbitrary disposal sequences.

---

## 3. Ownership timeline tests

Portfolio history is reconstructable from transactions (FINANCIAL_MODEL §3). That claim needs
proving, not asserting.

| Scenario | Expected |
|---|---|
| Card acquired day 30, priced from day 1 | Contributes 0 on days 1–29 |
| Card sold day 100 | Contributes 0 from day 100 onward; days 30–99 unchanged |
| Purchase backdated today to day 20 | History from day 20 changes — correctly |
| Price for day 40 corrected | Day 40 value changes; no other day moves |
| Full rebuild vs incremental recompute | **Byte-identical output.** The snapshot cache can never diverge from canonical transactions. |

The last row is the one that catches cache drift, which is the failure mode that makes a
dashboard quietly lie.

**M12 (`tests/db/m12_dashboard_snapshots.test.ts`, `tests/db/m12_queue.test.ts`,
`tests/db/m12_retention_rebuild.test.ts`, `tests/authorization/m12_dashboard.test.ts`,
`tests/data/dashboard.test.ts`).** The equality gate runs over a deliberately rich corrected
fixture — backdated acquisitions, partial sale, sale void restoring history, manual set/update/
clear plus a backdated correction landing inside cleared history, a price correction, a genuine
zero observation, an unpriced variant, sealed and graded holdings on manual-only valuation —
with every semantic column compared exactly (`computed_at` excluded). Around it: the ownership
boundaries (acquire/sale day edges, same-day acquire+sell ending at zero), as-of freshness
measured from D (a 60-day-old observation is real history at D−55; exact 30/31-day inclusion
edge), no future prices, no pre-tracking fabrication, the D-062 interval model including
deterministic resolution of a correction that backdates past an earlier-effective row AND the
reviewed clear-then-later-insertion corner (an explicit clear stays cleared — with provider
fallback proving the gap actually resolves automatically, and an unpriced gap staying honestly
missing; the atomic-replacement boundary pinned separately), per-date
CMV/ACMV/DCB/URC/CS/NSP/TTEP against hand-derived ledgers (F3/F5), the D-068 adjustment-share
DCB rule at its occurred_on boundary including a multi-unit lot with a real partial disposal and
indivisible flooring remainders (data proof, not just formula reading), NULL-not-zero honesty for
TTEP and THP before a user's first snapshot exists, reversed-range rejection (D-069), mixed
data-quality counts (automatic/manual/priced/unpriced/uncosted), monthly-spend F1 reconciliation
against `purchase_spending_summary`, the RRC/PUD split never collapsing into "profit", D-067
historical display-FX across a mid-history re-rate, zero-coverage gap flags, empty-account
honesty, queue LEAST-coalescing/drain/idempotence/concurrent-drain/future-work retention, shared
price/FX fan-out (sealed-only users excluded), and grant-level refusals for every engine routine
plus cache-forgery, cross-user read, admin-no-bypass and anon-denial coverage.

**M9.1 × M12 compaction (`tests/db/m12_retention_rebuild.test.ts`, D-070).** The cross-milestone
gate: dense daily observations older than 60 days → snapshot built → the REAL
`thin_price_snapshots()` runs → invalidation fires from the oldest deleted observation → drain
recomputes → the affected historical CMV point adjusts exactly once to derive from the retained
weekly facts (no fabricated zero/missing transition; a day whose covering fact survived stays
byte-identical) → every frozen ledger column identical before/after → deleting the cache and
rebuilding from scratch reproduces the post-compaction series exactly. Monday-aligned week
anchors keep survivor identity deterministic regardless of the run date.

The independent adversarial package (`test/m12-independent-adversarial`) mirrors the same
semantics from its implementation-blind oracle: scenario S/S2 pin the clear-vs-replacement
distinction end-to-end through the real RPCs, and the pure-domain suite asserts the resolved
interval rule directly (cleared value never resurrected; atomic replacement keeps the
replacement boundary; wedged backdated corrections never read as clears).

**P28 (`tests/db/p28_holding_quantity_removal.test.ts`,
`tests/authorization/p28_quantity_reduction.test.ts`,
`tests/data/collection-reduce-wire.test.ts`).** The quantity-correction RPC end to end against
real rows: remove/adjust/remove-all lifecycle effects on `list_portfolio`, per-lot chosen
provenance for multi-lot holdings, unknown-cost lots staying unknown (never 0), purchased-lot and
partially-disposed refusals with money/disposals/sale lines byte-identical after the refused
attempt, receipt-edit routing reconciling inventory and allocated money exactly, forged
cross-user lot ids rejected indistinguishably from unknown ones, M12 queue enqueued only when a
correction actually applied, hostile JSONB shapes with zero mutation each, and concurrency:
simultaneous strip-to-zero attempts both refused, reversed multi-lot payload orders never
deadlocking (one clean win, one refusal against the winner's committed state), and a racing
`create_sale` vs adjust serializing on one lock order. The wire-format suite pins that the client
passes the reduction array as jsonb, not a JSON string scalar.

**P43 (`tests/db/p43_reset_and_history.test.ts`,
`tests/authorization/p43_reset_history.test.ts`, plus entries in
`tests/authorization/function_grants.test.ts`).** The full reset matrix: User A seeded with a
raw known-cost quick-add, a graded holding + manual valuation, a sealed holding, a multi-line
purchase with an accessory line, a sale + disposal, tags/collections/memberships, M12 snapshot +
queue rows and every class of preserved setup metadata; reset asserts zero live holdings/lots/
transactions/valuations/snapshots/queue, an intact profile, preserved metadata counts exactly,
and B's canonical state untouched; idempotent second reset; the dashboard reading honestly empty
(no snapshot, nothing pending, zero totals) afterward. History read surface: every event kind
present, kind filters narrowing correctly, voided entries hidden by default and revealed by the
toggle, keyset pagination covering all events exactly once across pages of 3, purchase-origin
lots never double-reported as acquisitions. Authorization: anon denied both functions, no
`p_user_id` overload exists for reset (forged-target attempt fails in the schema cache), A's
feed never contains B's events, and A resetting never touches B. Atomicity is structurally
asserted rather than fault-injected — PostgREST executes one request in one transaction and the
FK-safe order is exercised by the full matrix; injecting a mid-function failure needs DDL the
test harness cannot reach (same disclosure class as M12's deep drain fault-injection).

---

## 4. Authorization suite — mandatory

Lives in `tests/authorization/`. Real users, real authenticated Supabase clients, every assertion
against the live API — not against application code that could be bypassed.

Fixture users are created the way the `redeem-invitation` function creates them: issue an
invitation, claim it, create the user through the Auth Admin API, record the redemption. Since M4
that is the only way, for anyone — the S2 trigger rejects an Auth Admin insert with no claim just as
it rejects a public signup. Every step of that route needs the secret key, which is exactly why a
browser cannot walk it.

For every user-private table:

| Attack | Expected |
|---|---|
| A reads B's row by id | Empty result, not an error leak |
| A updates B's row by id | 0 rows affected |
| A deletes B's row by id | 0 rows affected |
| A inserts a row with `user_id = B` | Rejected by `WITH CHECK` |
| A updates their own row, setting `user_id = B` | Rejected by `WITH CHECK` |
| A inserts a child row pointing at B's parent | Rejected by trigger (S1) |
| A reads B's data through an embedded resource (`/purchases?select=*,purchase_lines(*)`) | No B rows |
| A reads B's data through an RPC with B's id as an argument | Rejected |
| A enumerates `profiles` | Only own row |
| A reads B's Storage objects | Denied (once storage exists) |

**P200/P206 (`tests/authorization/p200_cross_tenant_matrix.test.ts`, `p200_sessions.test.ts`).** Catalog-driven: every public table must be RLS-enabled and classified (user-owned, shared, or server-only), the browser-callable function set must equal a reviewed list, and every `SECURITY DEFINER` function must pin an empty `search_path`; a new table or RPC fails the file until it is classified. A table that a migration still waiting to merge adds (P201's `price_sync_attempts`) is listed in `PENDING_SERVER_ONLY_TABLES`, so the file is green with and without it. The session file pins the known property that an issued access token works until it expires; an expiry case that cannot isolate expiry is reported as skipped, never as passed. Findings and owner decisions: `docs/security/P200_SECURITY_REVIEW.md`.

Plus invite-only enforcement (`tests/authorization/invite_only.test.ts`). Every row here is a
named test, and the ones that matter most are the ones a weaker design would pass:

| Attack | Expected |
|---|---|
| `signUp` for an address nobody invited | Rejected by the hook, with an invite-only message |
| **`signUp` for an address that holds a valid outstanding invitation** | **Rejected — and the invitation still works for the real invitee afterwards, with their password, not the attacker's** |
| `signUp` carrying forged `user_metadata` claiming an invitation | Rejected |
| Hand-built `/auth/v1/signup` body with `app_metadata`, `role: service_role` | Rejected |
| Auth Admin `createUser` with no invitation claim | Rejected by the S2 trigger — this is the test that fails if the trigger is dropped |
| Redeem a token nobody issued, or one altered by a character | Rejected |
| Redeem an expired invitation | Rejected |
| Redeem a revoked invitation | Rejected |
| Replay a token that already worked | Rejected; still exactly one redemption row |
| Redeem with an attacker's address in the request body | Ignored; the account is the invited address, and no account exists for the attacker's |
| Redeem with a password below the policy | Rejected, **and the invitation is still usable** |
| Two redemptions of one invitation in flight at once | Exactly one account, one redemption row, `use_count` of 1 |
| Guess a token | Infeasible: 256 bits, and only the hash is stored |
| Read `token_hash` as an admin, by column or by `*` | Refused at the SQL privilege level |
| Insert an invitation row directly to plant a chosen hash | Refused; no write grant |
| Call `claim_invitation` / `finalize` / `release` as a user **or as an admin** | Refused; service role only |
| Read `invitation_claims` from any session | Nothing; no policy, no grant |
| Set `is_admin` on your own profile | Refused; column has no client UPDATE grant |
| Admin reads another user's purchases, holdings or lots through the app API | Denied — `is_admin()` grants no data access |

**The suite is proven, not assumed.** Both gates were deliberately disabled on a throwaway branch
and CI was watched to fail on the named tests, before being reverted — the same technique M3 used
on an RLS policy. A security assertion nobody has watched fail is a security assertion nobody has
tested. See PROJECT_JOURNAL.md.

The suite is written table-driven so adding a table means adding a row, not a file. A new
user-private table without an entry fails a meta-test that compares the table list against the
covered list.

**M9 (`tests/db/m9_valuation_resolver.test.ts`, `tests/data/tcgdex-pricing.test.ts`).** The
valuation resolver is proven at the SQL layer, not just via the pure-TypeScript domain module
(`tests/financial/market-value.test.ts`, unchanged) — FX conversion, the `use_eu_pricing`
provider-preference branch and the F10 graded-card exclusion only exist in
`resolve_variant_market_values`/`get_holding_value_provenance`, so those need their own coverage
against real persisted rows: manual overriding fresh, fresh vs. stale vs. missing at the exact
3/30-day boundaries, a genuine zero observation resolving to `fresh` rather than `missing` (F14), a
graded holding never picking up its underlying printing's raw price even when one exists, quantity
multiplication for the holding-total figure, a simulated outage aging a snapshot from `fresh` →
`stale` → `missing` without ever zeroing the value (F9), and both directions of the
`use_eu_pricing` preference including its unambiguous fallback. The variant-safe price *mapping*
(TCGdex payload → candidate price per exact variant) is a separate, deterministic, no-network suite
against real captured payloads (`tests/data/tcgdex-pricing.test.ts`, same pattern as
`tests/data/tcgdex-provider.test.ts`/`norges-bank.test.ts`) — it locks in the embedded-vs-card-level
mapping rules and proves an ambiguous card-level shape resolves to no price rather than a guess
(prompt §15), including a real zero-price observation and a real missing-provider case captured
live rather than synthesized.

**M10 (`tests/db/m10_sales.test.ts`, `tests/authorization/m10_sales.test.ts`).** E2 and E7 are
proven against real stored rows (not just the pure-TypeScript version in
`tests/financial/worked-examples.test.ts`), with the explicit lot chosen exactly as the caller
specified — no averaging. Also covered directly against real rows: a gift/unknown-basis sale
(`cost_basis_at_sale`/`realized_result` both `NULL`, proceeds still counted, never a fabricated
profit); a mixed known/unknown sale (line-level split, sale-level `realized_result_nok_minor`/
`proceeds_from_uncosted_nok_minor` reconcile exactly to the frozen NOK total); partial-lot disposal
across two separate sales; the residual-consumption rule (D-060) across three separate sales of an
awkwardly-divisible lot, reconciling to the exact minor unit; `lot_cost_adjustments` division with
its own residual; fee/outbound-shipping/buyer-shipping allocation exactness (`Σ allocated = total`,
F6, for all three independently) including the zero-line-gross edge case; a genuine negative-NSP
loss sale (prompt §109-110, not rejected or clamped); a foreign-currency (manual FX) sale with
per-line NOK amounts reconciling exactly to the sale-level frozen total; void and double-void
(the second a named error, quantity never double-restored); D1 after a mixed history of partial
sale and void; concurrency (two simultaneous attempts to sell a lot's last unit — exactly one
succeeds, verified via `Promise.all` against real row locking); idempotency (a retried `create_sale`
call with the same key returns the original sale, never a duplicate); result-sort `NULLS LAST` in
both directions (an unknown-basis sale never sorts as +/-infinity); and F5
(`RRC + PUD = NSP − Σ known frozen cost_basis_at_sale`) aggregated over every non-voided line.

The authorization file proves what M10's SECURITY DEFINER choice (D-060) is actually for: a direct
`INSERT`/`UPDATE` against `sales`/`sale_lines`, even on one's own row, is rejected at the grant
level — not a business-logic check, a genuine absence of privilege. Also: a foreign `lot_id` in
`create_sale` fails with the same generic message as a nonexistent one (prompt §106, no existence
oracle); a stranger cannot update or void another user's sale; read isolation on all three tables;
and admin has no bypass (`sales_summary()` never mixes proceeds across users, matching the existing
`purchase_spending_summary()` pattern in `tests/authorization/m8_purchases.test.ts`).

**M9.1 (`tests/db/m91_retention.test.ts`, `tests/db/m91_value_pagination.test.ts`,
`tests/db/m91_market_movers.test.ts`, `tests/data/pricing.test.ts`).** Closes gaps the M9 review
found: `thin_price_snapshots` proven against an 18-month synthetic dataset (recent-vs-thinned
boundary, per-week/per-provider/per-variant separation, idempotency, history still usable after
thinning — TESTING.md §6a's own lesson about DROP+CREATE regressions is why this one is written as
an explicit gate, not assumed from code review); `list_portfolio`'s value_desc/value_asc keyset
pagination walked one row at a time against a seeded tie group (manual vs provider, fresh vs stale,
same unit different quantity, different unit same total, real zero vs missing, custom-collection
scope) to prove no duplicate or omitted row under a real tie; `get_market_movers`'s sort modes,
quantity-non-distortion (D-056) and cross-user isolation; and `summarizeCardPricing`
(`src/domain/pricing-summary.ts`) — the honest range/from-price logic Search result tiles render
from — as a pure, no-network unit-test matrix (one priced variant, several, partial coverage, all
missing, a genuine zero, an ambiguous/ignored candidate, one card's provider failure never
affecting another card in the same batch).

**M7 (`tests/authorization/m7_portfolio.test.ts`, `tests/db/m7_constraints.test.ts`).**
`custom_collections` fits the generic owned-table attack matrix and is folded into it; what needs
its own coverage is `custom_collection_members` (ownership depends on *two* parent rows, like
`holding_tags`) and the `list_portfolio`/`portfolio_counts` RPCs, which have no `user_id` argument
to forge — every predicate derives from `auth.uid()`. Tested there: a stranger cannot read, insert
into or delete membership from another user's collection either direction (their holding into the
stranger's collection, or the stranger's holding into their own collection); `list_portfolio` never
returns another user's rows; sort correctness (`name_asc` actually sorts alphabetically); filter
correctness (favourite, custom collection); and keyset-pagination completeness (walking the cursor
one row at a time returns every matching holding exactly once, in the same order as a single large
page). Invariant C1 (deleting a collection touches no holding/lot) is asserted directly against the
service-role client in the `tests/db/` file, matching the existing C1-style pattern in
`tests/db/m6_constraints.test.ts`.

**M8 (`tests/db/m8_purchase_ledger.test.ts`, `tests/authorization/m8_purchases.test.ts`,
`tests/data/norges-bank.test.ts`).** E3 and E10 are now proven twice — once as pure TypeScript
(`tests/financial/worked-examples.test.ts`/`fx.test.ts`) and once against real persisted rows via
`create_purchase`, which is the "database parity with the domain engine" requirement (the SQL port
of the largest-remainder allocator, `allocate_largest_remainder`, is asserted byte-identical to
`src/domain/allocation.ts`'s `allocate()` across a shared corpus in the same file). F1 (`GPO = CS +
HS`) is asserted over `purchase_spending_summary()`, including after a void. `void_purchase`'s and
`update_purchase`'s downstream-blocker checks were originally exercised only by directly setting a
lot's `quantity_remaining` below `quantity` under the service role — a proxy for the real thing,
since no disposal-producing milestone had shipped yet to create one for real. M10 is the first real
one; a genuine `create_sale`-produced partial disposal now exercises the identical blocker path in
practice (a source purchase becomes uneditable/unvoidable the moment any of its lots has a real
sale against it) — proven as a regression test, not a re-write of the M8 fixture-based coverage,
which stays exactly as useful for openings/grading/trades once those milestones ship too. The
`void_acquisition_lot` correction (D-047's neighbour, M8 prompt §62) is proven by
voiding one of a two-card-line purchase's two lots and confirming the parent purchase does not void
prematurely, then voiding the second and confirming it now does. `tests/data/norges-bank.test.ts` is
a deterministic, no-network regression against a real captured Norges Bank response (TESTING.md's
own "deterministic, no-network" pattern for provider adapters, matching
`tests/data/tcgdex-provider.test.ts`) — it proves the BASE_CUR/rate orientation and the
weekend-fallback behaviour without CI ever depending on the live API, per M8 prompt §92.

**M6 (`tests/authorization/m6_collection.test.ts`, `tests/db/m6_constraints.test.ts`).** The
generic table-driven attack matrix above covers `manual_card_definitions` (folded into
`simple-owned-tables.test.ts` — its shape is uniform enough to fit) but not `holding_tags` or
`manual_valuations`, whose ownership depends on *two* parent rows rather than one, or the
`add_card_acquisition`/`void_acquisition_lot` RPCs, which have no `user_id` argument to forge in
the first place — every write derives its owner from `auth.uid()` inside the function body
(SECURITY INVOKER). What is tested there instead: the RPC's resulting rows always belong to the
caller regardless of what else is asked for; a caller-supplied `storage_location_id` or
`manual_card_id` belonging to another user is rejected; a stranger cannot void another user's lot;
and `holding_summaries` (a `security_invoker` view) hides another user's holding exactly as the
underlying tables would.

---

## 5. Database tests

Constraints and triggers, exercised directly:

- `holdings` check: exactly one of `card_variant_id` / `sealed_product_id`
- `holdings_identity` partial unique index prevents duplicate state rows
- `acquisition_lots` check: `origin = 'purchase'` ⟺ cost basis present (M1)
- `purchases` check: `total = subtotal + shipping + customs − discount`
- Invariant D1: `quantity_remaining = quantity − Σ non-voided disposals`, enforced by trigger
- Void guards: voiding a purchase whose lot has been sold is rejected, and the error names the
  blocking sale
- Voiding an opening restores the source lot and voids pull lots; blocked if a pull was sold
- Cascade on account deletion removes all user-private rows and no catalog rows
- Every migration applies to an empty database and to a seeded one

**M5 catalog (`tests/db/catalog_constraints.test.ts`, `tests/db/search_cards.test.ts`,
`tests/data/tcgdex-provider.test.ts`, `tests/authorization/catalog.test.ts`):**

- `card_variants_identity_key` rejects a duplicate `(card_id, finish, stamp, subtype, size)`, and
  allows two rows differing only by stamp/subtype on the same card (the shape D-033 exists for)
- Two sibling variants of one card may share a `tcgplayer_product_id`/`cardmarket_product_id`
  (D-034 — no longer a unique column)
- The same `tcgdex_set_id` is accepted in two different languages; a genuine duplicate within one
  language is still rejected
- `cards.language` must match its set's language, enforced on insert and on re-pointing `set_id`
- `catalog_sync_runs` accepts a service-role write and is invisible to `authenticated`
- `search_cards`: name, set, collector number, combined name+number (including a `4/102`-style
  query), Japanese text, language filter, Energy category, no-result, wildcard/SQL-special input,
  pagination stability, a multi-variant card's `variant_count`, a missing-image card's
  `image_base_url` staying `NULL` rather than a placeholder
- The TCGdex provider adapter's mapping, pinned against real captured payloads (not synthesized
  shapes): the finish/stamp/subtype split, the `"generated"` sentinel, the boolean-flags fallback,
  Pocket-series detection

**M13 export (`tests/db/m13_export.test.ts`, `tests/db/m13_export_perf.test.ts`,
`tests/data/export-*.test.ts`, `tests/data/pagination-integrity.test.ts`,
`tests/ui/export-*.test.ts`, `test/m13-independent-adversarial/`):**

- DB/authorization (ephemeral stack, real JWTs through real RLS): full export as synthetic user B
  returns B's profile and zero rows owned by A across all sections; >2^53 money arrives exact
  end-to-end; null ≠ zero on a gift lot; forced pageSize=1 multi-page assembly with progress
  callbacks; identity manifest = exactly the referenced variants/curated products; cancellation
  propagation; unauthenticated refusal; production pagination constants pinned; an EMPTY account
  still yields a complete envelope and ten header-only CSVs (§22 honesty — "no files came back"
  fires only on literally zero artifacts)
- Pure domain: envelope validation incl. the strict-v1 policy (unknown data keys refused;
  same-version file with a new section refused — D-076); byte-identical determinism modulo
  exported_at; money-cast audit proving every declared money field is selected `::text` in its own
  section's select string plus frozen FX verbatim (§19); microsecond timestamp precision (§21);
  RFC 4180 writer matrix + property round-trips + free-text-only injection sanitization with
  legitimate numeric negatives untouched; pagination-integrity walker (truncation/gap/duplicate
  detection); reminder cadence
- UI: delivery dispatch matrix (share/picker/download, cancellation quiet, NotAllowedError surfaced
  per D-079) and the two-step flow reducer (D-078), including retained-artifacts retry
- Independent adversarial package (implementation-blind P37 source, PR #45): pure oracle suites run
  everywhere via `pnpm test:m13-adversarial`; its DB-backed cross-user suite and implementation-gated
  backup contract execute in CI's `db-tests` job against this same ephemeral stack (typecheck step +
  execution step, mirroring the M12 pattern). First-contact [M13 CONTRACT] failures were classified
  and bound deliberately (D-076); artifact-level owner-completeness asserts every seeded row arrives
  exactly once with frozen FX/allocations verbatim
- Export scale audit (D-059-style catastrophic-only gate): opt-in `M13_EXPORT_PERF=1` CI step seeds
  ~10k lots / 2k sales / 4k valuations on a throwaway account and times the real pipeline under the
  owner JWT, reporting duration, request count and artifact size

**M16 openings (`tests/db/m16_openings.test.ts`, `tests/authorization/m16_openings.test.ts`,
`tests/data/opening.test.ts`, `tests/ui/opening-*.test.ts`, `tests/e2e/openings.spec.ts`,
`tests/m16-independent/`):**

- DB core (ephemeral stack): E1–E16 scenario map — spend invariance with the exact frozen share
  (E1); the corrected 29995 residual proof in BOTH split orders (E2, D-060's once-only argument);
  gift/not-paid unknown-cost honesty (E3); all-card tracking incl. basic energy as first-class
  inventory and priced-path cross-checks against the resolver itself (E4); selected-pulls +
  both-or-neither remainder (E5); sell-pull NULL-basis discipline and proceeds (E6); over-open
  refusal (E7); concurrent 6+6 serialization (E8); anon denial ×6 surfaces + cross-user
  attacks + service-role defence-in-depth trigger (E9/E10); void lifecycles with the P53 §10
  purchase-stays policy (E11/I7/I8) and sold-pull void block naming the blocker (E12);
  backdated dirty_from (E13); reset isolation incl. counts + B-survival (E14, I15); History
  single-event discipline + no pull double-reporting (E15, I11) plus ONE Opening recent-activity
  row (I12); audit_events absence (E16)
- P53 integration cases layered onto the same suites: server-side idempotent create retry — one
  opening (I2), material-mismatch key reuse refused (I2b), key identifies the ORIGINAL operation —
  different pulls on the same key return the original opening unchanged (I2c), idempotent
  PROVISIONAL retry — one
  purchase, one opening, replay checked before the ledger write (I3); bought-and-opened total-paid
  29995 = unit 9998 + residual 1 with line-level honesty (I10); known-zero ≠ unknown (I6);
  explicit separate purchase correction after an opening void (I9); composite-uniqueness
  cross-user same-UUID independence
- P56 repair cases: post-reconcile canonical world — provisional purchase, source lot AND old
  disposal all voided while the opening stays live at the real lot with exactly one live opened
  disposal and GPO/CS equal to the real purchase only; re-open/re-sell of the retired provisional
  lot refused (P54 H1); reconcile target from a PROVISIONAL purchase refused, from a VOIDED
  purchase refused, from a live ordinary purchase succeeds (F55-10); retained-only coverage
  counts — a fully-sold pull leaves priced/unpriced counts and retained value but stays in sold
  count/proceeds, a partial sale contributes by remaining quantity (L1); direct constraint audit
  of the widened line-total CHECK envelope (below-unit rejected, above unit×qty+qty−1 rejected,
  legal residual accepted, quantity>0 and non-negative prices hold, create/update_purchase write
  excess-0); user-scoped draft store isolation and RESOLVE_MANUAL_CARDS persistence
  (tests/ui/opening-draft.test.ts)
- P59 integration-cleanup cases: Home recent-activity contract — the 'opening' type renders a
  nonblank "Opened" label and routes to `/openings/$openingId`, a bought-and-open coexists as one
  Purchase row plus one Opening row both clickable, null amount does not break the row
  (tests/ui/home-activity.test.ts); draft idempotency — ONE key per logical draft surviving every
  editing action, remount and failure, rotated only by RESET/post-success (R2); stale-'submitting'
  recovery loads back as retryable editing with all fields incl. resolved manual-card ids intact,
  editing/submitted drafts pass through untouched (R3); full integrated manual-card remount
  sequence reuses ONE definition identity across mounts (R16); route-scope reconciliation matrix —
  holding-scoped draft → generic entry drops the scope keeping pulls (no false "Nothing to open"),
  generic draft → explicit holding honors it, matching scope unchanged, submitted never reusable
  (R14); copy pins for honest provisional/reconciled wording, reconciliation sheet, wrapped
  manual-card failure, unpriced-retained marker and sold/partial pull states (R8/R9/R10/R11/R12);
  controller coverage-count/reconciledAt exposure + reconcile delegation and safe refusal mapping
  (R6-pure/R7); DB-gated: same key + different total paid refused with spend counted once (R4),
  same key + different purchased_on refused while full-match replay still returns the original
  (R5), list_opening_sources provenance columns distinguish provisional vs manual parents so the
  picker can mirror the server rule (R6)
- Pure domain: §5.3 return formula vs the worked examples; exact preview rule reproducing the
  writer byte-for-byte incl. 19996→9999 (I4/I5); ROI rounding; completeness marker pairing;
  bought-and-opened draft gates and input assembly; copy pins (never-0, no per-pull ROI, void-does-
  not-undo-purchase wording); controller mapping matrix against a mocked data layer (I1) incl.
  blocked-void outcomes and concise error mapping (§29)
- Export: backup v2 envelope (schema_version 2 only; v1 refused post-M16; openings section,
  counts, canonical ordering, `opening_id` linkage round-trip — I13); openings.csv projection
  incl. unknown-cost empty cell and provenance markers (I14)
- Independent adversarial package (implementation-blind P52 source, PR #53): pure oracles run
  everywhere via the standalone config (`pnpm exec vitest run --config
  tests/m16-independent/vitest.config.ts`); DB-gated economic/lifecycle/security/provisional/
  integration oracles bind execution-bound to the shipped atomic create-with-pulls surface
  (folded pulls, dedicated provisional RPC, total-paid slot — P53 §4 binding decisions recorded in
  helpers/contract.ts). First-contact classification at integration: ORACLE_BINDING_MISMATCH ×2
  adapted without loosening assertions (scalar lot dialect + folded pull attachment; provisional
  total-paid binder); UNEXECUTED_DB_GATED for everything needing the ephemeral stack. Its backup
  oracle arms the v2 BLOCKER: a generated post-M16 backup claiming v1 or missing
  openings/linkage fails the release. P62: discovery now enumerates the PostgREST OpenAPI with a
  dedicated AUTHENTICATED test user's JWT (a service-role fetch omits every user RPC under this
  project's exact grant model), so all implementation-gated oracles actually execute — 53/53,
  zero skips.

**M16 DB CI status:** EXECUTED FOR REAL AGAINST LOCAL POSTGRESQL (P60 execution + P62 repair and
re-run). GitHub Actions remains billing/startup-blocked repo-wide, so P60 reproduced the entire
db-tests CI job on this machine against an ephemeral local Supabase/Postgres stack (Docker
Desktop; repo-pinned CLI), and P62 re-ran it green after repairing what that first real execution
exposed: two runtime SQL bugs in the unhosted M16 migrations (provisional path wrote a
nonexistent `holdings.sealed_intent`; `openings` carried a `set_updated_at` trigger without the
column), the F-61-1 late-replay provenance seam, and the stale/binding test classes the run
adjudicated (CHECK-name semantics, backup v2 oracle, shared-catalog/FX fixture isolation, E15
recent-activity isolation). Final local gate state at the P62 head: fresh migrate from blank ✓;
db+authorization suites 578 passed / 0 failed / 1 opt-in skip (M13_EXPORT_PERF, executed
separately: ~10k lots exported in 2142 ms vs 60 s budget) ✓; grant audit clean ✓; hostile-grant
convergence via the M16 baseline ✓; m16-independent 53/53 with zero skips ✓; M12 scale audit,
10k-lot benchmark, snapshot performance/storage and price-snapshot storage all inside their
unchanged thresholds ✓. The hosted project is untouched; the first HOSTED execution remains the
pre-merge gate when CI or a manual hosted window exists.

**Exact money transport, P130-19 (`tests/db/p146_*.test.ts`, `tests/data/money*.test.ts`,
`tests/data/exact-json-guard.test.ts`, `tests/data/money-wire-structure.test.ts`; D-137, invariant M3):**

- `p146_transport_layers` — one exact bigint (2^53 − 1, 2^53, 2^53 + 1, 2^58 + 3, ~2^62) followed outward: Postgres,
  the raw PostgREST body, `JSON.parse`, an unguarded supabase-js client, `Number()`. Documents that the wire is exact and
  `JSON.parse` is the first layer to lose a value.
- `p146_exact_money_roundtrip` — the real `src/data` functions against the real stack (only the Supabase client handle
  is injected, and it is the app's own guarded client). Every money write and read above 2^53: purchase, edit, quantity
  product, EUR/USD/JPY with the frozen NOK conversion compared with the domain twin, negative sale results below −2^53
  (−(2^53 + 1), −2^58), a costed sale with F5 in bigint, aggregates whose *sum* exceeds 2^53 while every row is safe,
  manual valuation, cost basis, threshold, opening, and a keyset cursor whose rounded value would repeat a row. A reporter
  on the guard requires that no response ever needed its unsafe number quoted.
- `p146_transport_guard` — request refusal (nothing written), response quoting of a forgotten `::text`, and NULL/0
  through the data layer (unknown vs known-zero cost, uncosted vs break-even result).
- `p146_wire_surface_audit` — `pg_proc` is the source: every `*_minor` result column of an exposed function is `text`,
  a row-returning money RPC is always chained `.select(…)`, the raw-bigint helpers are never called by the client.
- `money.test.ts` — strict parse/serialise (empty string, `+`, `-0`, exponent, hex, whitespace, full-width digits, unsafe
  numbers rejected instead of `BigInt()`-ed), NULL vs 0, and property tests over the whole signed range with
  0, ±1, ±MAX_SAFE ± 1, powers of two and ten and both bigint limits.
- `money-wire-structure` — static rules: no `Number(<money>)` in the data layer, an explicit allowlist elsewhere, every
  money column in a select list is `::text`, every `p_*_minor` argument is serialised, one guarded client.

**Date-only defaults are local calendar dates — and the tests must be too (P147).** `initialDraft()`
and the forms default a date to the person's LOCAL day (`src/platform/local-date.ts`, P114). Two
assertions in `tests/ui/opening-draft.test.ts` expected the UTC day instead, so they failed only
between local midnight and UTC midnight (00:00–02:00 in Norway) and passed the rest of the day; the
product was right and the tests were wrong. They now build the expected date from the local getters,
and a fake-clock block (`process.env.TZ` plus `vi.setSystemTime`, the pattern of
`tests/ui/local-date.test.ts`) pins Oslo in summer and winter, UTC+14, UTC−11 and a control instant,
including a check that the UTC/local mismatch the cases rely on really exists at those instants.

**A suite must not leave its users behind (P147).** `tests/db/m12_dashboard_snapshots.test.ts` created
a user in `beforeAll` that `beforeEach` immediately replaced, so its id was lost and it stayed in
`auth.users` after every run (`deleteSyntheticUser` itself was correct). The user is no longer created,
and the suite's `afterAll` fails if any `m12-snap` user remains — a cheap pattern for any suite that
owns its fixtures.

---

## 6. E2E

Playwright, against a seeded synthetic dataset. Both desktop (1440×900) and mobile
(iPhone viewport, 390×844) for every flow.

Deterministic browser coverage runs against a build configured with a **placeholder** Supabase URL,
so every network call fails identically and public CI needs no remote credential. That is enough for
routing, guards, form semantics, error states and layout. Flows that need a live stack are proven in
the authorization suite instead, which is also where they belong — the browser is not what enforces
any of them.

| Flow | Assertions |
|---|---|
| Anonymous visit to `/` or `/admin/invitations` | Lands on sign-in; the admin screen does not render |
| Anonymous visit to `/catalog` or `/catalog/$cardId` | Lands on sign-in; the catalog screen does not render |
| Sign-in form | Password-manager `autocomplete` attributes; show/hide preserves the value; paste never blocked |
| Failed sign-in | One message, announced via `role="alert"`, naming neither half as the wrong one |
| Unusable invitation link | One message plus a way forward |
| Recovery request | Same confirmation regardless of the address |
| Recovery link with no session | Reported as unusable rather than silently blank |
| Layout | No horizontal overflow; controls clear a 44px touch target |
| Redeem invitation → sign in → session persists across reload | Against a live stack; manual or remote, not public CI |
| Add a card manually | Appears in collection; correct lot; dashboard totals move by the right amount |
| Add a card manually | Appears in collection; correct lot; dashboard totals move by the right amount |
| Multi-line purchase with shipping | Allocation matches E3 exactly, visible in the UI |
| Foreign-currency purchase | Original and NOK both shown; rate prefilled |
| Sell part of a multi-lot holding | Lot selector works; remaining quantity correct; realized result matches E7 |
| Void a purchase with a downstream sale | Blocked with a message naming the sale |
| Stale price | Marker rendered; value retained |
| Collection with 10 000 seeded lots | Grid interactive at every density; keyset pagination; no unbounded query; no image stampede |
| History view | Sold item absent from Collection, present in History with correct figures |
| Add a gift, then sell it | No profit figure anywhere in the flow |
| CSV export | Downloads; row count matches; amounts parse |
| Install as PWA | Manifest valid, icons present, standalone mode, safe areas correct |

Console errors and failed network requests fail the test. A flow that renders correctly while
throwing in the console is not passing.


### Price Check (P153)

- **Unit:** `tests/domain/price-check/`, `tests/data/price-check-fetch.test.ts`,
  `tests/ui/price-check-*.test.ts` (structural read-only guard, scan-session adapter, SSR render of
  every state). Expected values are literals, not the production helpers.
- **Browser (placeholder backend, desktop + iPhone profile):** `tests/e2e/price-check.spec.ts`,
  `price-check-scan.spec.ts` (real on-device scanner over a synthetic photo) and
  `price-check-graded-layout.spec.ts` (the real `ResultView` with synthetic graded fixtures:
  scroll, keyboard, axe in light and dark). The backend stand-in is
  `tests/e2e/support/price-check-backend.ts` (network boundary only, synthetic data); it logs every
  request.
- **Ledger non-mutation proof (real local stack, opt-in):**
  `tests/e2e/authenticated/price-check-ledger.spec.ts` — stack as in §6b. It needs `SUPABASE_URL`,
  `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and `P153_DB_URL` (the local `DB_URL`), refuses
  anything but a loopback stack, seeds one scannable catalog card, drains the portfolio recompute
  queue before each baseline (a pg_cron worker otherwise changes it mid-test) and compares every
  `user_id` table. Two worktrees must not share a stack: give each its own `project_id` and ports —
  in a copy of `supabase/` used through `supabase start --workdir`, so the checkout stays clean.

### Scanner + Price Check integration (P161)

The parent suites never met: P151's tests did not use Price Check's session and P153's never ran over
the real controller. These do.

- **`tests/ui/p161-scanner-price-check-integration.test.ts`** — real controller, real read-only port,
  real `PriceCheckScanSession`; doubles only for Tesseract, the visual worker (both counted), the
  catalog and the collection writer. Covers HIGH / visual-only / no-match, latest-wins in both finishing
  orders, 100 cancel/restart cycles with barriers, failure recovery, A→B during OCR, A→B→A, same-user
  refresh, a 100-scan mixed valid/invalid workload, and "no write, no leaked engine/client/bitmap/URL".
- **`tests/ui/p161-price-check-photo-input.test.ts`** — the shared decoder refuses pixel bombs before
  decoding; structural wiring of the scan page (page cannot be mounted here); no derived prices.
- **`tests/data/p161-search-prices-compat.test.ts`** — both skew directions of the function response.
- **`tests/e2e/price-check-p161-integration.spec.ts`** (placeholder backend, desktop Chromium + iPhone
  WebKit emulation, real workers): zero scanner workers after leaving, P130-10 through Price Check,
  hostile / corrupt photos then recovery, Cancel during a slow read, latest pick wins, no camera / reader
  / model for the text search, 320–430 px viewports, recorded cold-vs-warm text-search timing.
- **A/B scenarios appended to `tests/e2e/authenticated/price-check-ledger.spec.ts`** (real local stack):
  A→B during a scan, A→B→A, A→B during a held price lookup, same-user refresh mid-scan, overlapping
  photos, provider failure — every `user_id` table compared before/after.
- **Mutants:** `node scripts/scanner-p151/run-mutations.mjs --mutants scripts/scanner-p161/mutants.mjs`
  (17; the P151 list of 13 still runs by default). Real-browser mutants were also run by hand (page
  cleanup removed, pick guard removed): the browser specs failed for the intended reason.

---

## 7. Performance

Not micro-benchmarks. Two checks that map to real failure:

- Dashboard first meaningful paint with 10 000 lots and 12 months of snapshots: under 2 s on a
  throttled connection. It reads `portfolio_snapshots`, so this should be nearly independent of
  collection size — if it is not, the aggregation is in the wrong place.
- Collection grid with 10 000 lots: virtualised, keyset-paginated, no layout thrash, no N+1
  query. Asserted by counting network requests, not by timing.
- Image requests on first paint at 4-column density: bounded by what is actually visible plus a
  small prefetch margin.
- Price-snapshot volume: one row per watched variant per price kind per day. A seeded collection
  with heavy duplication must not inflate it (D-019).
- **The 10 000-lot Portfolio gate.** `scripts/portfolio-perf-benchmark.mjs` seeds an isolated
  synthetic account (never the owner's real one — M7 prompt §101) with 10 000+ lots — duplicates,
  five conditions, tags, storage locations, custom-collection membership, and (M9.1) real
  `price_snapshots` for ~70% of the variant pool so value_desc/low-value/missing-value exercise
  the resolver realistically — and times `list_portfolio` across every sort mode (3 repeated runs
  each, reporting first/median/max), filtered/scoped queries, both value_desc keyset pages and
  `portfolio_counts()`.
  **M9.1 wired this into CI itself** (`db-tests`, after the database/authorization suites): the
  script only needs the ephemeral stack's own local well-known service-role key, already exported
  for `pnpm test:db`, so the real 10k-lot timings are measured on every push rather than only when
  a session happens to have production credentials.
  **M9.2 fixed a real benchmark-validity defect (DECISIONS.md D-059):** immediately after the bulk
  seed, every seeded table's planner statistics are Postgres's literal "never analyzed" sentinel (a
  fresh ephemeral instance has had no autovacuum cycle in that short a window) — the planner falls
  back to no-information defaults and produces a catastrophic plan for *any* query touching those
  tables, `portfolio_counts()` included, regardless of that function's own shape. This is not a
  production risk (real holdings accumulate incrementally, and autovacuum's autoanalyze keeps
  statistics continuously current), but it made the benchmark measure the wrong thing. The script
  now runs `ANALYZE` on the seeded tables before timing anything — the same effect autovacuum
  provides in production, just synchronous rather than eventually-consistent — closing the gap
  between "milliseconds after a synthetic bulk insert" and a representative production state.
  **The benchmark now fails the step (non-zero exit, failing `db-tests`) if any call exceeds one
  generous catastrophic threshold (1.5s) or errors outright** — D-059's policy change: this defect
  class recurred three times without CI ever failing on its own benchmark, and with representative
  statistics guaranteed before every timed call, a multi-second result is no longer measurement
  noise. This is still not a tight per-sort millisecond budget (the "microbenchmark theatre" this
  section warns against) — it is one wide backstop wide enough that ordinary CI-runner variance
  cannot trip it. `scripts/portfolio-perf-explain.sql` (`--explain` flag, not run by default) is
  available for a future investigation: it captures real `EXPLAIN (ANALYZE, BUFFERS, SETTINGS)`
  evidence pre- and post-`ANALYZE`, impersonating the seeded synthetic user via the same JWT-claim
  technique Supabase's own stack uses. The milestone gate itself is still also behavioural — a real
  browser at this scale stays interactive, verified manually and recorded in
  HANDOVER.md/PROJECT_JOURNAL.md, not by this script's numbers alone.
- **Price-snapshot storage capacity.** `scripts/price-snapshots-storage-benchmark.sql`, also run in
  CI's `db-tests` job against the same disposable ephemeral database, seeds a representative
  365,000-row synthetic `price_snapshots` dataset (500 variants × 2 providers × 365 days) and
  measures real `pg_total_relation_size`/`pg_relation_size`/`pg_indexes_size` and the resulting
  bytes/row — the actual number COST_POLICY.md's capacity projection is built on, not the earlier
  computed estimate. Never run against a database holding real data.
- **M12 snapshot-engine gate.** `scripts/portfolio-snapshots-benchmark.mjs`, also a permanent
  `db-tests` step: seeds one synthetic account at realistic scale (~10k lots across ~400 days, a
  ~3,500-variant catalog with daily observations over the trailing 120 days for ~70% of it,
  disposals across time, manual valuations), ANALYZEs post-seed (D-059), then times full-cache
  rebuilds over 30/90/365-day ranges, one production-shaped mutation→queue→drain incremental
  cycle plus its idempotent repeat, and all four signed-in Home read RPCs; finally measures real
  `portfolio_snapshots` storage via `pg_total_relation_size`. Same single-generous-threshold
  policy as above: background rebuilds fail past 60s, Home reads past 1.5s, any outright error
  fails — a multi-second Home read is a defect, a slow-but-bounded background rebuild is a
  finding to investigate (prompt §99).

---

## 6a. Standing checklist — DROP+CREATE-ing a nontrivial function

D-054 (M9.1): M7.1's number-sort migration had to `DROP FUNCTION`+`CREATE FUNCTION` `list_portfolio`
(a new parameter changes a function's identity, so `CREATE OR REPLACE` was not available) and, in
retyping the body from scratch, silently reverted M7's real 10,000-lot performance fix back to a
per-holding `LATERAL` aggregate. CI's ephemeral fixtures were far too small to expose the regression;
it survived undetected until M9 needed to rewrite the same function anyway and a real benchmark
caught it.

Whenever a migration `DROP`s and re`CREATE`s a nontrivial function for a signature change:

- [ ] Diff the old and new function body side by side, not just against a mental model of "what
      changed" — a full retype makes it easy to silently lose an unrelated fix.
- [ ] Inspect the aggregate/join architecture specifically: materialized CTE + `GROUP BY` shapes
      are deliberate performance fixes in this codebase (`list_portfolio`, `portfolio_counts`,
      `select_price_sync_batch`) — a `LATERAL` correlated subquery reappearing is the specific
      regression class this checklist exists to catch.
- [ ] Explicitly confirm every known performance and security fix that touched the old body
      survived into the new one (grep DECISIONS.md/PROJECT_JOURNAL.md for the function's name).
- [ ] Run the relevant regression test — for `list_portfolio`/`portfolio_counts`, that means the
      real large-Portfolio benchmark (§7), not just CI's small fixtures.

Do not rely on developer memory for this. A migration that touches one of these functions should
treat this list as part of its own review, every time.

---

## 6b. Local authenticated E2E (P94)

The standing gap §6's own table names ("Redeem invitation → sign in → session persists across
reload | Against a live stack; manual or remote, not public CI") is now closeable LOCALLY and
automated — not solved for public CI (no Supabase credential belongs there), but no longer an
excuse for every signed-in form flow to go untested by anything but manual owner review.

**Stack lifecycle (P210).** Start the stack with `pnpm lifecycle up --name <name>` or run the whole suite under `pnpm lifecycle run --name <name> -- <command>`, and stop it with `pnpm lifecycle down --name <name>` when you finish; one stack at a time, volumes preserved, never someone else's stack. The rules and the recovery mode are in [DEVELOPMENT.md §4](DEVELOPMENT.md#task-owned-local-stacks-mandatory-for-automated-sessions-p210).

**What it is.** A THIRD Playwright project, `desktop-chromium-authenticated`
(`playwright.config.ts`), driven against a real local Supabase stack:

1. A `setup` project (`tests/e2e/authenticated/auth.setup.ts`) creates a synthetic user through
   the exact invitation-issue → claim → `createUser` → finalize path `tests/db/setup.ts`'s
   `createSyntheticUser` already uses for every DB/authorization fixture in this repo (never
   `auth.admin.createUser` alone — the S2 signup-gate trigger refuses that by design), then signs
   in through the REAL `/login` form (never a hand-constructed `localStorage` session — Supabase's
   client-side session shape is an implementation detail no test should depend on) and saves the
   resulting browser state to `playwright/.auth/e2e-user.json` (gitignored).
2. `desktop-chromium-authenticated` specs (`tests/e2e/authenticated/*.spec.ts`) reuse that saved
   state — signed in already when each spec starts.
3. A `teardown` project (`auth.teardown.ts`) deletes the synthetic user afterward.
4. A second `webServer` — Vite's own dev server on port 4174, not the placeholder-backend
   production preview on 4173 — configured with the REAL local `VITE_SUPABASE_URL`/anon key, so
   real sign-in and real data actually work. The existing placeholder-backend suite (§6, port
   4173) is completely unaffected; the two never share a build or a port.

**Why opt-in, not part of the default `pnpm test:e2e` run:** it needs a local Supabase stack
already running and freshly migrated, which `pnpm test:e2e` alone must never require (a laptop
with no Docker running still gets the full placeholder-backend suite). Gated behind
`PLAYWRIGHT_AUTHENTICATED_E2E=1`, which is what registers the three extra projects at all.

**Testing a genuine SPA client-side transition, not a full page reload (P111).** A bug class this
app has hit twice (D-110, D-121/P109) only reproduces when the SAME React component instance
survives a route/search-param change — Playwright's `page.goto()` always performs a real top-level
browser navigation, which tears down and rebuilds the whole document regardless of the target URL,
so it would trivially "pass" either regression for the wrong reason. `entity-switch-regression
.spec.ts` instead drives the exact mechanism the app's own router relies on for back/forward:

```ts
await page.evaluate((path) => {
  window.history.pushState({}, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}, targetPath)
```

This changes the URL and fires the event TanStack Router's history adapter listens for, without
any document reload — the same component instance re-renders with new `useSearch()`/route-param
values, exactly like a real browser back/forward between two earlier client-side navigations
would. Reach for this whenever a regression is specifically about state surviving (or correctly
NOT surviving) a same-instance transition; an ordinary `page.goto()` is fine for everything else.

Fixture-heavy specs sharing the ONE synthetic e2e user (`entity-switch-regression.spec.ts`,
`private-routes-smoke-entity-detail.spec.ts`) run `test.describe.configure({ mode: 'serial' })` —
concurrent fixture creation (`add_card_acquisition`/`create_purchase`/`create_opening_from_
provisional`) for the same user under the default parallel workers hit a real Postgres deadlock
this session, unrelated to whatever behavior the spec exists to prove.

**Two pages, one browser profile: identity switch and sign-out (P143, D-134).** Supabase auth state
is shared between tabs through the same `localStorage` entry and a `BroadcastChannel` named after
its storage key, so a cross-tab identity change can only be tested with two pages of ONE Playwright
context. Two layers, deliberately:

- `tests/e2e/auth-identity-lifecycle.spec.ts` and `tests/e2e/auth-signout.spec.ts` run in the
  DEFAULT `desktop-chromium` project against the placeholder backend — no Supabase stack, so they
  are part of the ordinary CI run. The "other tab" is played by `simulateOtherTabAuthChange`
  (`support/fake-session.ts`), which writes the shared storage key and posts the very message
  supabase-js would; every Auth endpoint is mocked with `page.route`, and the session is seeded ONCE
  per tab (a plain `addInitScript` would re-seed on reload and hide a resurrected session).
- `tests/e2e/authenticated/auth-identity-real.spec.ts` and `auth-signout-real.spec.ts` repeat the
  scenarios against a real local GoTrue: page 2 imports the app's own client module from Vite's dev
  server and performs a real `signInWithPassword` / `signOut` / `refreshSession`; the sign-out
  file also asks the server whether the old refresh token is still accepted, which is what makes
  "confirmed" and "unconfirmed" verifiable instead of asserted. Each test uses its own disposable
  users (never the shared `e2e-auth` session — a sign-out is GLOBAL scope).

Unit level: `tests/ui/auth-identity-boundary.test.ts` (the real component's key with `useAuth`
mocked, transition rules, property tests) and `tests/ui/auth-end-session.test.ts` (scripted failure
modes plus the REAL installed `AuthClient` over a stub `fetch`; its CANARY test fails if a future
supabase-js starts removing an expired session on a failed sign-out by itself).

**A running operation across an identity change (P145, D-136).** `tests/e2e/authenticated/auth-inflight-real.spec.ts`
pauses a REAL submission of A's between its steps, switches the shared identity from the other tab,
releases the pause, and asks the service role what reached the database. Two pauses, so the guarded
window is named: `holdRequest` holds one request at the network layer (it already carries A's bearer;
releasing it models "an already-dispatched request completes as A"), and `installSessionLookupGate`
parks `supabase.auth.getSession()` — the call supabase-js makes to pick the token, in production a
token-refresh round trip — so the operation has started but has no bearer yet. The helpers live in
`tests/e2e/authenticated/support/two-tab.ts`. Every scenario has a positive control (the same
operation with no switch is recorded for A), and the negative assertions also record that the guarded
request was never ISSUED (`recordRequests`), because "nothing appeared in B" alone would pass if the
continuation were merely slow. Covered: purchase create (multi-step, manual card, check-to-dispatch,
same-user refresh/user update, other-tab and own sign-out, A -> B -> A), purchase edit, sale create and
edit, the openings wizard, add-to-collection, profile, reset and export. Unit level:
`tests/ui/identity-lease.test.ts` (rules and a model-based property), `tests/ui/leased-client-flows.test.ts`
(the real data functions through the real supabase-js client against a stub backend that attributes
every write to the bearer it received) and `tests/ui/identity-lease-coverage.test.ts` (the ledger:
fails on a raw `useMutation`, a write function without `LeasedDb`, or missing wiring).

**Both protections on one client (P147, D-138).** The identity lease (D-136) and the exact-money
transport guard (D-137) were built and tested separately; a merge of the two would have left every
leased write without the guard while every existing suite stayed green, so the combination has its
own tests. `tests/data/p147-composition-scenarios.ts` holds six scenarios (a large amount through a
leased client; an unsafe JSON number refused while a decimal string passes; an identity switch before
dispatch, with and without this tab having heard about it; a same-user refresh; A → B → A; a sign-out)
whose assertions read the BACKEND — what arrived, under whose bearer, what was stored — never what the
client says it checked. `tests/data/p147-leased-transport-composition.test.ts` requires them to pass
against the production composition and shows the guard is on the ordinary app client too;
`tests/data/p147-cross-track-mutations.test.ts` runs the same scenarios against five compositions that
each lack exactly one protection (no guard; no identity check; `Number()` at a money argument; a lease
reactivated by A → B → A; a lease killed by a same-user refresh) and requires each to fail. The five
were also applied to the production files one at a time (PROJECT_JOURNAL P147). Real stack:
`tests/db/p147_auth_money_integration.test.ts` (real GoTrue sessions and a real `refreshSession()`,
PostgREST, PostgreSQL; ledger read through the service role as `col::text`) and
`tests/db/p147_combined_stress.test.ts`, a seeded campaign (`P147_STRESS_SEED`, `P147_STRESS_CASES`)
that mixes switches, refreshes, sign-outs, large/zero/unsafe money, replays, ambiguous retries and
concurrent duplicates with deterministic scheduling — every race is a parked session lookup released
by the test, never a sleep. Both use `SimulatedTab` (`tests/db/leased.ts`), which hands out the
production leased client.

**Independent review tests (P148).** Written to be a second opinion, not a copy: `tests/data/p148-guard-adversarial.test.ts`
checks the exact-money transport guard against the platform's own JSON parser (`JSON.parse` reviver source text, an
independent definition of "number token") over generated documents, plus response, failure, stream and abort handling;
`tests/db/p148_independent_identity_money.test.ts` runs a deterministic checkpoint matrix — an identity action performed
inline at four points of a request's path (before the session is read, after it was read, before dispatch, after the server
committed) x six actions — for a purchase, a negative-net uncosted sale and a portfolio reset, all with amounts a JavaScript
number cannot hold, against a real stack, with the expected outcome derived from the D-136 contract rather than from the
implementation; it also covers several operations pending at once, the idempotency matrix (property order, representation,
FX rate, currency, one minor unit above 2^53, NULL vs known zero) and the completed-event date contract.
`tests/e2e/authenticated/p148-*.spec.ts` repeat the identity scenarios in a real browser with 2^53-scale amounts, audit
390/430 px layout for large amounts, and reproduce the password-change case of D-139. Mutations that each fail at least one of
them: leased client bypassed on a write, guard removed from the leased client, `Number()` at a money argument, a stale lease
after A → B → A, NULL read as 0 (mapper and helper), the idempotency comparison disabled in the database, four guard defects
(string escapes, the 2^53−1 boundary, negative numbers, failed responses treated like successes).

**Credential-lookup failure tests (P149, D-140).** A transient failure of the session lookup behind a write must neither end
the identity lease nor be silent. `tests/data/p149-auth-lookup-contract.test.ts` pins what the installed auth-js does (session /
`{ null, null }` / `{ null, error }` / rejection; retryable vs non-retryable errors; the backoff and the 60 s failure cache; the
refresh race lost to another tab) with the real library and a scripted network under a fake clock, so an upgrade that changes it
fails a test. `tests/ui/p149-credential-lookup.test.ts` scripts the lookup (every answer, identity precedence in both orders,
retry with the same key), `tests/ui/p149-credential-lookup-real-auth.test.ts` produces the same answers with the real auth-js and
an authority fed from its `onAuthStateChange` exactly like `AuthProvider`, and `tests/ui/p149-leased-mutation-hook.test.ts` drives
the real `useLeasedAction` hook without a DOM (`react-dom/server` renders the component once; a mutation-level `onError` runs in
TanStack Query's mutation cache whether or not anything is subscribed) to prove the form is told. `tests/e2e/authenticated/p149-refresh-failure.spec.ts`
runs it in a real browser against the real local stack, making ONLY the refresh endpoint unreachable (the RPC is never blocked);
its retry test waits out the library's one-minute failure cache, so the spec takes about three minutes. Do not edit files under
the repository while it runs: the Vite dev server reloads the page on some changes and a test then fails for a reason that is not
the product's. Mutations that each fail a test: a failed lookup revokes the lease again, a failed lookup returns an empty token,
the hook swallows credential errors (the unit hook test and the browser test both fail), a failed lookup outranks an observed
identity change, `runWithLease` stops replacing the surfaced error, and the form rotating its idempotency key after the failure
(browser test only).

**A second cross-file hazard, fixed: selling through the UI from the shared pool (P147).** Every
spec of the authenticated project shares one synthetic user, and the fixtures default to the same
Pikachu holding, so their lots share a pool. The sale form pre-fills a holding's first lot; a test that
saved a sale on that holding could sell a lot another worker had just created for its own edit test,
which then failed with "card has already been partially disposed" — in a parallel run only, passing
alone. The rule: the shared Pikachu pool is read-and-edit-only, and a spec that presses "Save sale"
sells from `ISOLATED_SALE_VARIANT` (`tests/e2e/authenticated/fixtures.ts`), which no other shared-user
spec touches. `tests/config/e2e-fixture-isolation.test.ts` enforces both halves statically, because the
failure needs parallel workers and an unlucky order and a run that happens to pass proves nothing.
Specs that create their own users (`auth-*-real`) have their own inventory and are out of scope.

**Check which tree a local E2E run actually tested (P147).** The authenticated project serves the app with `pnpm exec vite --port 4174` and `reuseExistingServer: !process.env.CI`, and the placeholder project does the same on 4173: if anything already listens there, Playwright uses it. With several worktrees and other tools on one machine that can be another tree's dev server. Before trusting a local run, confirm nothing listens on the port beforehand and that the server answers with this tree's source (for the integrated tree: `curl http://localhost:4174/src/data/supabase-factory.ts` contains `createAccessTokenSupabaseClient`). Two runs also raced when started twice by mistake — both rebuild `dist/` — and produced blank-page a11y failures that were not a product defect.

**A third one: an absurd amount in the shared ledger (P147).** `exact-money-input.spec.ts` used to type 90 071 992 547 409,93 kr into the shared user's ledger. The Purchases list, which every smoke test loads, then overflowed a 390 px viewport by 6 px, and `private-routes-smoke` failed in one combined run while passing alone — reproduced deterministically with `--workers=1`, exact-money first. The spec now creates and signs in its own user, and rule 3 of the isolation check rejects any 15+ digit amount in a shared-user spec. The overflow itself (a 16-digit amount in a narrow list row) is pre-existing and recorded in BACKLOG; it is a product decision (wrap, truncate or limit), not something a test should hide.

**A route that matches nothing looks like a test that passes (P147).** `edit-form-async-race` and the sale case of `entity-switch-regression` routed `**/rest/v1/rpc/update_purchase` (and `create_sale`) to hold a slow response. The data layer calls its RPCs as `.rpc(...).select(<columns>)`, so the real URL is `…/update_purchase?select=…` and a glob that ends at the name does not match it (probed: it matches the bare path only). Nothing was ever held — in the trace of a failing run the RPC completed in 28 ms — so the specs passed or failed on whether a poll happened to catch a 30 ms `Saving…` state, while claiming to test a slow response arriving after an entity switch. That is the intermittent failure of four combined runs on the integrated tree, and it exists at the released base too. Routes now match with or without a query string, each test asserts the request really was held (`expectHeld`, `holdRequest(...).reached`), and `tests/config/e2e-route-patterns.test.ts` forbids a bare-path RPC glob in any spec. With a genuine hold all seven tests pass in repeats — the product was right, the tests were not looking — and putting the bare glob back fails them loudly. A green result that never depended on the thing it names is the worst kind of green: when a test's premise is an interception, assert that it happened.

**Count what the reloaded page sends, not what the old one still does (P147).** The real sign-out test (`auth-signout-real.spec.ts`, and its mocked twin) reloads after a failed remote sign-out and asserts that the old refresh token is never presented to Auth. The old document is still running auth-js's retry loop for its failed refresh, and one attempt falls at about 3.15 s — exactly where the test reaches `unroute()` and `reload()`. An attempt in that gap was counted although nothing was stored and the sign-in form was shown; it failed one combined run in three and 2 of 48 runs under CPU load (0 of 32 on the P145 tree in the same conditions: the window is a few tens of milliseconds and the trees differ by that much). Both tests now count only requests after the main frame's navigation commit (`framenavigated`); making `ensureStoredSessionRemoved` a no-op still fails them, and the fixed real test passed 48 of 48 under the same load. `expect.soft` around a count is a smell worth remembering: the soft assertion made the test look like it had several independent checks when only one of them was racing.

**Cross-file hazard, fixed: a real sign-out used to invalidate every other test's session (P112).**
`supabase.auth.signOut()` defaults to GLOBAL scope (correct, intended product behavior — it revokes
every session for the account, not just one tab), so `account-boundary.spec.ts`'s two specs
clicking the real "Sign out" button used to kill the ONE shared `e2e-auth` session every other
authenticated spec inherits via `auth.setup.ts`'s `storageState` — any test running afterward
(same worker or a different one; the token was already revoked server-side, not merely raced)
would suddenly find itself signed out, failing for a reason unrelated to what it actually checks.
Fixed by giving `account-boundary.spec.ts` its own disposable "A" user
(`test.use({ storageState: { cookies: [], origins: [] } })` plus a real UI sign-in in its own
`beforeEach`), exactly like it already did for "B" — its sign-out now only ever touches a user
nothing else depends on. The full authenticated project runs green under normal parallelism again;
no `--workers=1` workaround needed.

**How to run it:**

```bash
pnpm db:reset
# then, in the same shell:
eval "$(pnpm exec supabase status -o env | sed -n 's/^\(SUPABASE_URL\|SUPABASE_SERVICE_ROLE_KEY\|SUPABASE_ANON_KEY\)=/export &/p')"
# (or export SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY / SUPABASE_ANON_KEY by hand from that output,
# matching exactly what `pnpm test:db` already requires — see §5)
PLAYWRIGHT_AUTHENTICATED_E2E=1 pnpm exec playwright test --project desktop-chromium-authenticated
```

**What it proves that nothing else in this repository does:** real, signed-in, UI-driven form
behavior — not just routing/guards/layout against a placeholder backend (§6), not just RPC-level
authorization (§4). In particular:

- **Unsaved-work protection under a real stale-deployment trigger** (D-100, F-40): Purchase
  Add/Edit, Sale Add/Edit and a nonempty scanner batch must each REFUSE the automatic reload
  (`StaleDeploymentBanner` shows the blocking prompt instead) when the form/batch holds real
  unsaved input; a genuinely clean route (dashboard) still auto-reloads. The trigger itself is
  simulated exactly the way `tests/e2e/stale-deployment.spec.ts` already does —
  `window.dispatchEvent(new Event('vite:preloadError'))` — no real stale build is needed.
- **Sale Add's holding-prefill dirty-baseline fix (N-14, P94)** specifically needs a REAL signed-in
  session with a REAL holding to prefill against — exactly the case no other suite could exercise
  before this infrastructure existed. See `tests/e2e/authenticated/unsaved-work-protection.spec.ts`.
- **Account-boundary privacy**: signing out one synthetic user and signing in a second must leave
  no trace of the first's in-memory state (scanner batch, unsaved purchase) — see
  `tests/e2e/authenticated/account-boundary.spec.ts`.

**Scope actually covered by this session (P94) vs. left for a future one:** Purchase Add and Sale
Add (with a real holding prefill) are covered end-to-end; Purchase Edit/Sale Edit and a real
nonempty scanner batch (camera + OCR against a fake media stream) are NOT yet — they need,
respectively, a pre-existing purchase/sale fixture and a `--use-fake-device-for-media-stream`
Chromium launch flag this session did not wire up. The infrastructure (setup/teardown/webServer/
project wiring) supports adding both without further scaffolding.

---

### 6b.1 The connected user journey (P203)

`tests/e2e/authenticated/journey-invited-user.spec.ts` walks one new person through the product in a
clean account, UI only: redeem a real invitation, search the catalog, record a purchase, see the cost
basis, see that a card with no market price shows **no value** (not zero), see a provider price appear
**with its source and date**, set a manual valuation and prove the cost basis and the ledger total do
not move, return to market value, sign out (protected routes refuse, no session left in storage), sign
back in to the same data, and treat an emptied session store as signed out.

**P210 extension.** The same account's journey now also: lets a provider price go stale (ten days:
still shown, marked stale, cost untouched), disappear (value absent again, never zero or the cost) and
return; adds a second holding through the add-to-collection form with an unknown cost (counted,
unpriced, "No recorded cost for any lot", adds nothing to value or spend); cross-checks the totals
(`portfolio_counts`, `get_dashboard_summary`) as the **signed-in user's own RPCs** in exact minor units
against what the page shows and the ledger holds; has a second invited person see none of it in the
browser and through RLS; ends a session whose refresh token the server refuses; and finally deletes
the journey's own account through the UI and proves nothing it owned is left.

The deletion step is destructive for the account it signs in as, so it runs only when the Supabase
target is loopback AND `ERASURE_REGISTRY_URL` is a local test sink that answers
(`deletionStepBlocker`); otherwise a `deletion-step-skipped` annotation names the reason and the
step is not counted as exercised. Local runs: `pnpm lifecycle up --name <n>` gives each stack its own
registry port (the sink's chain file is named by port in the temp directory and is keyed to the stack
that wrote it, so the shared default 8787 meets a stale chain and refuses every deletion).

The other authenticated specs each prove one mechanism; this one covers the seams between them. It
uses a private catalog card made for the run (the shared catalog is read by other specs and
`price_snapshots` is unique per day), seeds only the provider price and an FX rate behind the UI, waits on
visible state rather than time, and removes everything it created in `afterAll`. Mutating an expected
value (market value or cost) makes it fail, which was checked when it was written.

## 6c. Scanner hardening suite (P151)

Deterministic regressions for the scanner's lifecycle, cancellation, input safety, cache and confidence
rules. Every asynchronous ordering is driven by explicit deferred promises (no sleep is the only proof).

| File | Proves |
|---|---|
| `tests/ui/scanner-p151-ocr-lifecycle.test.ts` | worker finishing after `dispose()` is terminated (P130-10); 100 open/close cycles across every dispose-vs-load ordering → 0 live workers; a hung `recognize()` times out, discards its worker and does not wedge the queue |
| `tests/ui/scanner-p151-visual-client-lifecycle.test.ts` | `dispose()` is terminal (no worker resurrection); dispose during init settles; crash and 30 s wedge terminate the worker; bitmaps closed on every path; 100 randomized lifecycles |
| `tests/ui/scanner-p151-ocr-pipeline-cancel.test.ts` | `runOcrAnalysis` stops within one recognition of an abort, including while queued behind another scan for the canvas pool |
| `tests/ui/scanner-p151-controller-ordering.test.ts` | latest-scan-wins, stale scans never publish diagnostics / debug URLs, dispose aborts, 100-scan burst → 1 result, no collection write |
| `tests/ui/scanner-p151-image-input.test.ts` | header sniffing (PNG/JPEG/GIF/WebP/BMP, 20,000 fuzzed inputs), limits, bombs refused **with the decoder never invoked**, hostile and degenerate files, recovery |
| `tests/ui/scanner-p151-guarded-capture.test.ts` | a capture finishing after a reset never reaches the store; 200 randomized interleavings → 0 live URLs |
| `tests/ui/scanner-p151-state.test.ts` | a rejected photo is recorded on the start / no-match screens and cleared by every new attempt |
| `tests/ui/scanner-p151-worker-cache.test.ts` | HTML never cached and self-healed; 50 index generations keep the cache at one generation; integrity purge |
| `tests/domain/scanner/p151-confidence-policy.test.ts`, `tests/data/scanner-p151-confidence-real-index.test.ts` | visual-only never HIGH (20,000-run property); the moderate-tier disagreement cap; variant never inferred; a fixed-seed slice on the real index |
| `tests/ui/scanner-p151-identification.test.ts` | the read-only contract: mapping, no `commitBatch`, cancellation as a result |
| `tests/ui/scanner-p151-stress.test.ts` | orchestration stress (below) |
| `tests/e2e/scanner-lifecycle-p151.spec.ts` | real Chromium, real workers: 0 live workers after repeated cold-start exits; a late capture leaves 0 blob URLs; bomb file → message and recovery; cancel/restart |
| `tests/e2e/scanner-mobile-p151.spec.ts` | iPhone-14 emulation matrix (portrait, landscape, rotation, denied camera, slow CPU/assets, background/foreground, leave mid-scan) — emulation, not a device |

**Stress (`pnpm scanner:stress`).** Seven modes — repeated scans, mixed valid/invalid frames, open/close,
cancel/restart, bounded concurrency (in `scanner-p151-stress.test.ts`), plus worker crash/recovery and
cache eviction (the lifecycle and cache files above, which the runner also invokes). `pnpm test` runs a
20-iteration smoke size; `pnpm scanner:stress` runs 100 per mode (~35 s); `--scale 10` multiplies it;
`-t "mode 4"` selects one mode. Real controller, `runOcrAnalysis` and canvas pool over doubles for
Tesseract, the visual worker, the catalog and the canvas surface — it proves orchestration (no leaked
worker / URL / bitmap / timer, no stale publication, bounded work), **not** recognition quality or
real-browser memory.

**Real-browser benchmark.** `pnpm exec tsx scripts/scanner-p151/browser-bench.mjs --url http://localhost:4391
--label <name> [--cpu 4]` against any `pnpm build && pnpm preview` copy (fake session, stubbed catalog,
synthetic fixtures). Compare two builds back to back on one machine; the numbers are not device numbers.

**Confidence audit.** `pnpm scanner:confidence:audit [--samples 1500] [--out f.json]` — real production
index, real matcher, synthetic proxies (there is no real-capture set); prints before/after HIGH-correct,
false-HIGH and manual counts per distortion regime.

**Mutation checks.** `node scripts/scanner-p151/run-mutations.mjs [--only M3,M6]` re-introduces 13 old
defects one at a time; it refuses to run over uncommitted edits, counts a kill only for a real assertion
failure (or a timeout for a hang defect — vitest reports a timeout as an opaque `STACK_TRACE_ERROR`),
never for a load/compile error, and verifies every file is restored byte-for-byte (SHA-256).

**Running the e2e specs.** `playwright.config.ts` gives `pnpm build && pnpm preview` 120 s to come up and
a full build can exceed that on a loaded machine. Build first with the placeholder env, start
`pnpm preview --port 4391`, then `PLAYWRIGHT_PREVIEW_PORT=4391 pnpm exec playwright test <spec>
--project=desktop-chromium` — the global setup requires the served build to match the current commit and
a clean tree.

## 6d. Cross-track suite (P164)

Everything here exercises two or three of the tracks at once. The witnesses are independent of the code under test: the account each
request's bearer token belongs to (JWT `sub` read from the browser's own request log), the row count and md5 of **every** `user_id` table for
**both** accounts (discovered from `information_schema`), and what the page shows.

- `tests/data/p164-price-check-real-transport.test.ts` — raw JSON text through the real exact-transport guard and a real client into Price
  Check: valid strings (18 digits) arrive exactly; an unsafe bare headline, an unsafe bare `valueMinor` and an unsafe literal anywhere else
  are refused; the marker is absent for a conforming body.
- `tests/data/p164-search-prices-skew.test.ts` — both skew directions of `search-prices` with the real mapper, wire builder and clients; a
  legacy emission (`Number(bigint)`) is refused by Price Check and yields no price in the existing consumer. The rows are built by the function's
  own expressions, pinned in its source text.
- `tests/e2e/authenticated/p164-cross-track.spec.ts` — 12 scenarios: authenticated scan → explicit variant → price; direct A → B mid-scan;
  A → B → A; same-user token refresh (in-progress scan and confirmed result); a held 620-line export (one line 2^53+1) while B signs in and prices;
  the same export completing exactly; refresh outage during Price Check and during an export (recoverable error, identity untouched, retry works);
  sign-out during scanner start-up; Add to Collection writes only on submit; a two-item `/scan` batch across an account switch.
- `scripts/p164/mutants.mjs` — 16 mutants (`node scripts/scanner-p151/run-mutations.mjs --mutants scripts/p164/mutants.mjs`).

**Run it.** Same as §6b, with one addition: export `P153_DB_URL="$DB_URL"` (the P161 ledger spec reads it). The authenticated project runs with
**any number of workers** (P165: `--workers=1` is no longer needed; see §6e for why it was).

**Local-stack hygiene learned here.** A `test:db` run that is killed midway leaves catalog fixtures behind (reset before re-running). pg_cron jobs are
deactivated on the local stack (`update cron.job set active=false` as `supabase_admin`). Until P165 a *complete* DB run also left two extra Pikachu printings
(`catalog_constraints.test.ts` never removed them), which CI's own order — `pnpm test:db`, then the authenticated project on the same database — turned into a
failure of `price-check-ledger.spec.ts` (see §6e). The DB test now removes them; a spec that needs a single-printing card still must not pick one the DB suite
touches, and a spec that uses a multi-printing card must choose a printing explicitly.

## 6e. Parallel authenticated E2E: who owns what (P165)

P164 recorded one failure in the full authenticated project under `--workers=2` (`price-check-ledger.spec.ts` `beforeAll`, six dependent tests not run) and
worked around it with `--workers=1`. The cause was **not load**: both specs inserted their own row for the card the scanner photo prints, and `cards`
is unique on `(set_id, local_id)` (`23505 cards_set_id_local_id_key`). A separate card in another set is no isolation either: `search_cards` looks across
the whole catalog, so both cards would be candidates of every scan (measured: two rows for "Fauxosaur EX 049"). What can be isolated is ownership.

| Fixture | Owner | Rule |
|---|---|---|
| Synthetic users, their ledgers, per-account provider prices | each spec | `createSyntheticUser` (unique email per call); deleted in that spec's `afterAll`, before the lease is given back |
| The printed card "Fauxosaur EX 049" and its two printings | the lease helper `support/scanner-fixture-card.ts` | fixed ids, identical for every spec; a lease is a shared Postgres advisory lock on a dedicated session; idempotent untargeted `ON CONFLICT DO NOTHING`; deleted only by the **last** holder; a killed holder's lease disappears with its session; refuses a third printing (the explicit-variant tests stay meaningful) |
| The portfolio recompute queue | `support/settle-derived-tables.ts` | wait until no due row is left for the spec's own users; a plain drain returns at once when another worker's transaction holds the rows (`SKIP LOCKED`) |
| Market data (`fx_rates` EUR/USD → NOK) | shared, identical values | both specs upsert the same values on the same key; nothing deletes them |

- `tests/db/p165_scanner_fixture_lease.test.ts` (real advisory locks, barriers observed in `pg_locks`, 25 seeded randomized interleavings, a killed
  holder, a stray row on the printed identity, a third printing) and `tests/db/p165_settle_derived_tables.test.ts` (two real sessions).
- `tests/config/e2e-fixture-isolation.test.ts` gained the static rules: no spec inserts a catalog card, exactly the specs that scan the printed photo lease it,
  users are removed before the lease is released, nobody drains the queue by itself.
- Verified under real parallelism (local stack, 106 migrations): the two specs together with 2 workers (21 passed); both specs with `--repeat-each=2` and
  4 and 3 workers, i.e. all four serial groups running at once including a spec against itself (40 passed each). Repeat with `--repeat-each=N --workers=M`
  where `M >=` the number of serial groups to force the worst overlap.
- **Second defect, not about parallelism:** CI runs `pnpm test:db` and then the authenticated project on the same database. A complete DB run left two extra Pikachu
  printings (`catalog_constraints.test.ts`), and the ledger spec's single-variant step searched Pikachu — a failure reproducible with `--workers=1`. Fixed at both
  ends (see D-165).
- **The whole authenticated project, 165 tests scheduled (`--workers=4`, this 12-thread desktop):**

  | run | result |
  |---|---|
  | 1 (before the fixes above; after a full DB run) | 159 passed, 1 failed, 5 not run — the Pikachu assumption |
  | 2 (fresh reset → DB suite → project) | 164 passed, 1 failed — `p149-refresh-failure` "refresh endpoint unreachable": `waitForURL` timed out 60 s after the 62 s cool-down. Not reproduced in 10 concurrent repeats of that test (12/12) nor in a six-worker run with two cross-track specs (36/36); **cause not established** |
  | 3, 4 | 165 passed |
  | 5 (slower machine: 10.2 min against 8.9) | 157 passed, 4 failed, 4 not run — a race in the ledger spec's phase log (the Home page's own dashboard reads, issued after the sign-in wait, counted as Price Check "writes"; fixed by attributing requests to the page that issued them) and three 30 s `networkidle` timeouts in `private-routes-smoke.spec.ts` |
  | 6 (final test code; a Vite server that logged every event: no dependency re-optimisation or reload) | 165 passed |

  Read a failing full run against this list before suspecting fixtures: the specs that wait on wall-clock windows (the P149 outage test's 62 s cool-down, the
  30 s smoke tests) are the ones that move when the machine is busy. Against a database with 104 migrations the same project passes 162 of 165 (§ compatibility in HANDOVER).

**Independent seam tests (P165).** Written from what the real code produces, not from P164's values:
- `tests/data/p165-search-prices-real-function.test.ts` + `scripts/p165/edge-harness/` — the real `search-prices` code (index.ts and `_shared/*`)
  executed under **Deno** with the provider's HTTP answer and the two database reads controlled (`import_map.json` stubs `npm:@supabase/supabase-js@2.112.3`,
  so a version bump there needs the map updated). The response text is inspected before any parser sees it and then pushed through real clients into the
  real consumers. Needs `deno` on the PATH; **without it those tests are skipped with a warning** (CI has no Deno today), the frozen-wire tests always run.
- `tests/db/p165_scanner_commit_lease.test.ts` (real controller + real `addCardAcquisition` + production leased client, A → B → A with a lookup in flight,
  an unheard storage rewrite), `tests/db/p165_export_overlap.test.ts` (two exports overlapping in one tab; the last request in flight),
  `tests/ui/p165-read-only-scanner-runtime.test.ts`, `tests/domain/price-check/p165-variant-resolution.test.ts` (126 list shapes).
- `tests/ui/p165-scan-session-latest-wins.test.ts` — 400 random orders of scan start / cancel / dispose against the real session.
- `scripts/p165/mutants.mjs` — 14 mutants; the runner takes `config` per mutant for the database suites. Run it on a disposable copy of the tree:
  `node scripts/scanner-p151/run-mutations.mjs --mutants scripts/p165/mutants.mjs`.
- Tooling traps found here: scripting an edit turned `\b` into a backspace character inside a regular expression (an assertion that could never match) and a
  `\n` inside a string literal into a real newline (a module that no longer loaded), in a shell heredoc and in a JS template literal alike. After scripting
  edits into a file, load it and `grep -c $'\x08'` it.

## 7a. Privilege-convergence tests

Three steps in `db-tests`, and the order is the point (SECURITY.md §5.9):

1. `scripts/grant-audit.sql` against the freshly migrated database — the intended surface is what
   the catalog actually holds.
2. `tests/db/sql/hostile_grants.sql` puts the database into the legacy auto-expose state the
   deployed project was in, and asserts that state took effect. The audit must then **fail**; if it
   passes, CI fails on that instead, because an audit that cannot fail is not a check.
3. `supabase/migrations/20260820140000_m41_privilege_baseline.sql` is re-applied — the real
   migration file, not a copy, so the test cannot drift from the thing it verifies — and the audit
   must come back clean.

The suites then run against a database that has been through that cycle, rather than one that was
never wrong. That distinction is what M4's escalation cost.

**M7 extends step 2** to also grant blanket `EXECUTE` on every routine to `PUBLIC` — the privilege
class named-role revokes cannot touch (SECURITY.md §5.9/§3.2.1, D-042) — so the audit's new
PUBLIC-grant check is proven able to fail before the re-applied baseline is trusted to have fixed
it, the same "an audit that cannot fail is not a check" reasoning applied to the gap M6's own
journal entry flagged as unclosed.

`tests/authorization/system_owned_columns.test.ts` asserts the same restrictions behaviourally, one
column at a time, probing with a filter that matches no rows: PostgreSQL checks column privileges
when it plans the statement, so this asserts the privilege rather than an interaction between a
privilege and a fixture.

---

## 8. Real-device checks

Emulation is not Safari. A manual checklist, recorded with dates in
[PROJECT_JOURNAL.md](PROJECT_JOURNAL.md):

- [ ] Install to iPhone home screen; correct icon and name
- [ ] Standalone launch, no browser chrome
- [ ] Safe areas correct with the home indicator, in both orientations
- [ ] Keyboard does not obscure form fields; numeric keypad for amount inputs
- [ ] Session survives an app switch and a cold start
- [ ] An invitation link opens, shows the invited address, and the platform password manager offers
      to generate and save a password
- [ ] Sign in with the saved credential, without leaving the installed app
- [ ] Password recovery email arrives and the link opens the reset screen
- [ ] Camera permission persists through a scanner session (the R9 risk, when the scanner exists)
- [ ] M15 scanner on installed iPhone PWA: one permission prompt per cold start; zero prompts
      across a 20+ card in-route session; guide framing comfortable at arm's length; OCR reads
      real cards end-to-end; no upward memory drift across a long session (the standing P68
      IPHONE_DEVICE_GATE — Chromium cannot certify any of this)
- [ ] Charts respond to touch; pinch and pan behave
- [ ] Android: install, launch, core flows

---

## 9. Test data

All fixtures committed to Git are synthetic. Real collection data never enters the repository.

Seeds live in `supabase/seed/` and produce: two users (for isolation tests), a small catalog
subset referencing real TCGdex ids (public facts, safe to reference), invented purchases with
round numbers chosen so allocation edge cases appear, one opening with tracked pulls, one
grading submission, one partial sale, one holding with a missing price and one with a stale
price.

A fixture that depends on today's date goes through `tests/db/lib/fixture-dates.ts`
(`monthlyFixtureDate`), never through `setUTCMonth` / `setUTCDate` arithmetic on a "10th of the
month": the purchase-date trigger rejects a date after today + 1 day, so a hard-coded day passes on some days
of the month and fails on others (P186: "monthly spend reconciles" failed on days 1-8). The helper has pure
regression tests for day 1, 2, 10, month end, a leap day and the year boundary.

Amounts are deliberately chosen to produce inexact division — a shipping charge of 100 over
three lines is worth more as a test than one of 90.

### 9.1 Destructive suites and tools only run against a local stack (P203, P206)

The database, authorization, independent adversarial and authenticated-E2E suites, the P117 / P120 /
P123 / P132 campaigns, the portfolio benchmarks and the synthetic-account seeders create and delete
`auth.users` rows with the service-role key or write over a direct Postgres connection. They read
their target from the same environment variables an operator exports for a hosted-project script, so
a shell still holding hosted values must not be able to aim them at Production. There is no
"throwaway hosted project": the only hosted project is Production.

`scripts/lib/local-target.mjs` is the one definition of "local" (`tests/support/local-target.ts`
re-exports it). It is plain ESM so `node`, `tsx`, Vitest, Playwright and CI shell steps load the
same code.

- **API URLs** (`SUPABASE_URL`, `VITE_SUPABASE_URL`): http(s), host exactly `localhost`, `127.0.0.1`
  or `[::1]`, no userinfo. The WHATWG-parsed hostname is judged, never a substring, so
  `localhost.evil.com`, `127.0.0.1.nip.io`, `http://localhost:80@evil.example` and
  `http://127.0.0.1@evil.example` are remote. Numeric spellings of 127.0.0.1 are normalised and
  accepted; `0.0.0.0`, other 127/8 addresses, IPv4-mapped IPv6, `localhost.` and `*.localhost` are
  refused because a name that must be resolved is not a verified loopback endpoint.
- **Postgres URLs** (`DB_URL`, `P153_DB_URL`): postgres(ql), the same host rule, and no query
  parameter beyond `sslmode`, `connect_timeout`, `application_name`, `statement_timeout`: libpq and
  node-postgres let `?host=`, `?hostaddr=` and `?service=` override the host written in the URL.
- Values containing whitespace, control characters or a backslash are refused: the URL parser
  rewrites them, another parser (libpq, curl) may not.
- **Erasure registry** (`ERASURE_REGISTRY_URL`): the address the stack's *containers* use to reach the
  harness's own sink — loopback, `host.docker.internal` or a private IPv4 literal (`172.17.0.1` on a CI
  runner). This is a separate rule from the database rule, so a safe local stack is not rejected
  because Docker names its host differently, and a public registry name is still refused.
- **Keys**: a legacy JWT carrying a project `ref` claim is refused behind any URL (a tunnelled hosted
  project). Opaque `sb_*` keys cannot be inspected and rely on the URL rules.
- Unset variables are accepted; error messages name the variable and the host, never userinfo,
  query or a key.

Enforcement is layered. A Vitest `globalSetup` (`tests/support/local-target-global-setup.ts`) runs in
`vitest.db.config.ts` and the three independent packages; `playwright.config.ts` asserts when the
config loads; `createServiceClient()` / `createAnonClient()`, `tests/db/raw-sql.ts`,
`HeldLockSession` and `scripts/lib/psql-exec.mjs` re-check at the point of use; and every script
under `scripts/` that can reach a service-role key or a database either calls
`assertLocalTestTarget(process.env)` as its first statement or reaches the service role only through
the guarded harness. `tests/config/local-target-guard.test.ts` covers the policy and the runners
(it starts each runner against a hosted-looking URL); `tests/config/local-target-entrypoints.test.ts`
classifies every tool under `scripts/` (a new tool fails until it is classified; read-only and
Production-by-design tools are listed with a reason), tests the harness helpers and starts each guarded
tool as a process to prove it exits before any network traffic. A new Supabase-backed vitest config
must add `tests/support/local-target-global-setup.ts` to its `globalSetup`.

---

## 10. CI

Added when the application scaffold exists, not before — an empty pipeline in a docs-only
repository is noise.

Three validation jobs (`build-and-test`, `native-checks`, `db-tests`), on every push to `main` or a
`release/**` branch and every pull request. This diagram names every mandatory
step; see §11 below for which of the two release-only/manual scripts and campaigns mentioned
elsewhere in this document are deliberately NOT here.

```
native-checks   install (root + apps/mobile-spike) → stage scanner assets (index from the repo,
                model by pinned revision + SHA-256, cached) → native typecheck → lint → unit suites
build-and-test  = static-checks + browser-e2e (3 shards)            [aggregator, P210]
  static-checks   install → typecheck → lint → format → domain + property tests → build
                  → platform build verifier (dist/_headers, dist/sw.js artefact gate, P139)
                  → link/route checker (static dist/ mode, P139) → secret scan
  browser-e2e     install → browsers → playwright --shard=N/3 (desktop + iPhone + desktop WebKit
                  for the p202/p210 specs, placeholder backend); each shard builds its own app
db-tests        = db-suites + authenticated-e2e                     [aggregator, P210]
  authenticated-e2e  own stack → cron off → timeouts → redeem-invitation reachable
                  → authenticated E2E (real sign-in, real local Supabase, §6b, P139)
  db-suites       supabase start → db reset → grant-audit → hostile-grant convergence
                → assert redeem-invitation is reachable → database + authorization suites
                → independent M12 adversarial suite (typecheck + execution + perf audit)
                → portfolio/snapshot/storage performance benchmarks
                → independent M13 adversarial suite (typecheck + execution) → export perf audit
                → independent M16 adversarial suite (execution, P139 — see §11)
                → generate types
```

**Aggregated required checks (P210).** The three required check NAMES are unchanged
(`build-and-test`, `db-tests`, `native-checks`; the Production release verifies them by name,
`scripts/lib/release-verify.mjs`). The first two are aggregator jobs that `needs` the parallel jobs
above with `if: always()` and run `scripts/ci/require-jobs.mjs`, which fails unless every needed
job **succeeded**; skipped, cancelled, missing and unexpected jobs fail it
(`tests/ops/ci-require-jobs.test.ts`). A matrix job's result is the combination of all its shards,
so one red shard fails `build-and-test`. `tests/config/ci-workflow-hardening.test.ts` fails if a
job is added without being listed in an aggregator, if `continue-on-error` appears, or if the full
Browser E2E or the authenticated run is dropped or duplicated. Measured effect: docs/PROJECT_JOURNAL.md
"P210". To change the shard count, change both `matrix.shard` and the `/3` in the Playwright command,
which that test pins together.

`native-checks` (P190) is deliberately light: no emulator, no Android SDK, no credentials, no Supabase
stack. The native backend suite (`test:backend`), device journeys and the Android/iOS builds stay local
(§6g, docs/mobile). The scanner model is fetched from a Hugging Face revision pinned by commit and
verified by SHA-256 before use; the cache is keyed on the pin file and the staging script re-hashes
whatever it restores, so a cache can never substitute different bytes.

`db-tests` runs a full ephemeral Supabase stack on the runner — migrations from empty, seed, then
every database and authorization test. It uses **no remote credentials of any kind**, which is what
keeps CI reproducible from Git alone and keeps the real project out of the blast radius.

**CI is a reproducibility gate, not a statement about a deployed project.** That distinction cost
a real finding: the same migrations produced different privileges on CI and on the dev project,
because the project auto-granted the Data API roles more than the migrations then revoked. Green CI
coexisted with a live privilege escalation. `scripts/remote-security-check.mjs` closes the gap —
the same assertions against a real deployment, using only the publishable key, so running it can
never leak a credential. It is a step in the security checklist, not an optional extra.

The reachability check before the auth suite is not ceremony. If the edge runtime were not serving
`redeem-invitation`, the redemption tests would fail for an unrelated reason, or worse, a future
refactor could make them vacuous. Asserting a nonsense token comes back `400` from our own handler
proves the thing under test is actually there.

Migrations are applied deliberately through the Supabase CLI, never automatically from CI.

### 10.1 Release evidence report (P203)

`pnpm release:evidence [--run required|all|<gate,...>] [--sha <40-hex>] [--no-ci]` writes a non-secret
per-commit report to `release-evidence/<sha12>.md` and `.json` (gitignored): the exact commit and
whether the tree is clean, the local gates it ran on that commit (typecheck, lint, format, unit
tests, build; optionally Browser E2E and the DB suites) with durations and redacted failure tails,
the status of `build-and-test`, `db-tests` and `native-checks` on that exact SHA read through
`gh api`, the declared standing gaps (`scripts/lib/release-evidence-gaps.json`) and the static
skip sites in test code.

An item that did not execute is never PASS: it is NOT_RUN (not requested), MISSING (GitHub reports
no run), PENDING or UNKNOWN. The verdict is READY only when every required item is PASS on a clean
checkout at the reported commit; otherwise INCOMPLETE, or FAILED when something failed. Exit codes:
0 READY, 1 FAILED, 2 INCOMPLETE, 3 the checkout moved while gates ran. A READY report authorises
nothing — the script cannot deploy and `tests/ops/release-evidence.test.ts` fails if a deploy,
push or workflow-dispatch command appears in it.

### 10.2 CI runtime, reporting and failure evidence (P203)

Measured on the green runs of `main` on 2026-10-08: `build-and-test` and `db-tests` take about 22
minutes each — Browser E2E ~16 min, authenticated E2E ~10 min, database and authorization suites
~5 min, Supabase stack start ~2 min — and `native-checks` about 75 seconds. Dependency installation is
8-10 seconds, so no pnpm cache is configured; it would not pay for itself.

- **Timeouts.** Every job has `timeout-minutes` (45 / 45 / 15, about twice the observed time).
  `tests/config/ci-workflow-hardening.test.ts` requires it and also pins the job names (they are the
  required status checks), the read-only default permission and a retention period on every artifact.
- **Job summary.** Each of `build-and-test` and `db-tests` ends with a step, run even when the job
  failed, that writes the slowest files per suite and **every Playwright test that passed only on a
  retry** (`scripts/ci/test-summary.mjs`, fed by Vitest JUnit and Playwright JSON under `ci-results/`).
  CI allows two retries, so a flaky test is green; this summary is the only place that records it. It
  reports and never gates.
- **Failure evidence.** A failed `db-tests` uploads redacted logs of every Supabase container for seven
  days (`scripts/ci/collect-diagnostics.mjs`) before the stack is stopped. The generated erasure-registry
  credentials are masked before they reach any later step.
- **REST readiness.** After the PostgREST restart the job polls REST through the gateway instead of
  sleeping; a gateway that kept the old upstream is restarted.

Not changed, deliberately: the two long jobs still run serially inside one job each. Sharding Browser
E2E would shorten wall time but needs the three required check names preserved by an aggregating job;
that is a separate change (recommended in the P203 report), not a side effect of this one.

## 11. CI coverage inventory (P130-28/P139)

Every validation surface in this repository, classified by where it actually runs. "Documented but
never run" does not count as covered — this table exists so that stops being true by omission.

| Surface | Classification | Where |
|---|---|---|
| Typecheck / lint / format | `FAST_REQUIRED_CI` | build-and-test, every push/PR |
| Domain + property tests (`pnpm test`) | `FAST_REQUIRED_CI` | build-and-test |
| Build | `FAST_REQUIRED_CI` | build-and-test |
| Platform build verifier (`verify-scanner-platform-build.mjs`) | `FAST_REQUIRED_CI` | build-and-test (P139; was `NOT_RUN`) |
| Link/route checker, static mode (`check-links.mjs`) | `FAST_REQUIRED_CI` | build-and-test (P139; was `NOT_RUN`) |
| Browser E2E (placeholder backend, desktop + iPhone) | `FAST_REQUIRED_CI` | build-and-test |
| Secret scan (gitleaks) | `FAST_REQUIRED_CI` | build-and-test |
| DB + authorization suites (`pnpm test:db`) | `FAST_REQUIRED_CI` | db-tests |
| Grant-audit + hostile-grant convergence | `FAST_REQUIRED_CI` | db-tests |
| Authenticated E2E (real sign-in, TESTING.md §6b) | `FAST_REQUIRED_CI` | db-tests (P139; was `MANUAL_ONLY`) |
| Independent M12 adversarial suite (typecheck + execution) | `FAST_REQUIRED_CI` | db-tests |
| Independent M12 adversarial scale audit | `FAST_REQUIRED_CI` (catastrophic-only threshold, D-059) | db-tests |
| Portfolio/snapshot/storage performance benchmarks | `FAST_REQUIRED_CI` (catastrophic-only threshold) | db-tests |
| Independent M13 adversarial suite (typecheck + execution) | `FAST_REQUIRED_CI` | db-tests |
| M13 export scale audit | `FAST_REQUIRED_CI` (catastrophic-only threshold) | db-tests |
| P157 export suites: CSV formula/structure/exactness/scale/Quick CSV (`tests/data/export-*`, `pnpm test`) and `tests/db/p157_export_integrity.test.ts` | `FAST_REQUIRED_CI` | build-and-test, db-tests |
| P157 export browser spec (`tests/e2e/authenticated/export-integrity.spec.ts`, real download + file read-back) | `FAST_REQUIRED_CI` | db-tests (authenticated E2E) |
| P162 exports under the identity lease: the lease block of `tests/data/export-fetch-attacks.test.ts`, `tests/data/export-quick-portfolio-csv.test.ts`, `tests/ui/export-file-delivery.test.ts` (delivery gate), `tests/ui/export-identity-lease-coverage.test.ts` (wiring ledger), the production-path block of `tests/db/p157_export_integrity.test.ts` (real stack, `SimulatedTab.beforeRequest`) | `FAST_REQUIRED_CI` | build-and-test, db-tests |
| P162 two-tab export browser spec (`tests/e2e/authenticated/p162-export-lease.spec.ts`: A → B → A, sign-out, a real token refresh, Quick CSV; downloads read back from disk) | `FAST_REQUIRED_CI` | db-tests (authenticated E2E) |
| Independent M16 adversarial suite (tests/m16-independent) | `FAST_REQUIRED_CI` | db-tests (P139; was `NOT_RUN` — package existed, never wired in) |
| `db:types` generation + diff-on-commit expectation | `FAST_REQUIRED_CI` | db-tests |
| `scripts/deployment-check.mjs` (live Cloudflare headers/CSP/PWA) | `RELEASE_ONLY` | manual, after any deploy — needs a real `DEPLOYMENT_URL` + `SUPABASE_URL` CI never has |
| `scripts/preview-verify.mjs` (live build-identity/scanner-index/model reachability) | `RELEASE_ONLY` | manual, same reason |
| `check-links.mjs` live mode (`DEPLOYMENT_URL` set) | `RELEASE_ONLY` | manual, same reason — static mode above is the CI-safe half |
| `scripts/remote-security-check.mjs` | `RELEASE_ONLY` | manual, needs a real publishable key; SECURITY.md §13 |
| `pnpm db:backup` / `db:backup:regression` | `RELEASE_ONLY` (before any migration touching real data) | manual, ops |
| `test/p132c-independent-finance-regressions` | `MANUAL_STRESS` | manual, Docker, adversarial gate for future changes to the P132 correction RPCs specifically (HANDOVER.md) — expensive (100+500-iteration strict modes), not every-PR material |
| `scripts/p132b/deadlock-campaign.ts` | `MANUAL_STRESS` | manual concurrency campaign |
| `scanner:visual:benchmark*` / `scanner:recognition-lab:*` / `scanner:ocr:benchmark:*` | `MANUAL_STRESS` | manual, offline research scripts against real image corpora, not correctness gates |
| `scripts/verify-norges-bank-contract.mjs` | `MANUAL_STRESS` (external API contract) | manual — asserts a live third party's response shape; a CI-scheduled run would be a freshness check, not a PR gate |

**Env-gated test policy (P130-28/P139):** every suite above that reads `SUPABASE_URL` /
`SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` (`pnpm test:db`, the M12/M13/M16 independent
packages, the authenticated E2E project) is required in CI, and CI explicitly supplies those
variables (`db-tests`' "Export local Supabase connection details" step, run before any of them).
Locally, absent that env, each one skips with an explicit stated reason — the intended developer
convenience (docs/TESTING.md §6b, `tests/m16-independent/README.md`'s own "Case classification"
table) — never a silent, unexplained pass. The two are not in tension: "required in CI because CI
supplies the env" and "an optional local convenience skip when it doesn't" describe the same suite
correctly in its two different contexts, per this file's own §8 instruction not to make a local
convenience test universally fail just because an env var it can supply for itself is briefly
absent mid-setup.

## 6f. The CI job must provide what the E2E specs read (P188)

`price-check-ledger.spec.ts` reads `P153_DB_URL` (§6d "Run it") and refuses to run without it, but the `db-tests` job exported only `DB_URL`. Run by hand against a
local stack with the CI's own variable names, the first full authenticated project of the merged line failed that spec's `beforeAll` and left six dependent tests
unrun. Neither P164 nor P165 could have seen it: no GitHub run existed for either. The job now exports `P153_DB_URL` from `supabase status` (local stack only), and
`tests/config/e2e-ci-env.test.ts` fails if any `process.env.X` read under `tests/e2e/authenticated/` is not exported by `ci.yml` (with an explicit allow-list of
variables the runner or a default supplies). Lesson: after merging suites, run the authenticated project with exactly the environment the workflow builds, not the
one a developer's shell happens to have.

The same first run showed two timing failures under two workers on a busy desktop that passed when re-run alone (recorded with their re-run results in
`docs/release/P188_RELEASE_CANDIDATE.md` §4): a sign-in that did not leave `/login` within 15 s, and the P149 refresh-outage spec waiting 90 s for its alert.
Do not read a single red run of these as a regression without re-running the spec alone; do not read a green re-run as proof the cause is gone either.

**Documentation checks in CI (P188).** `node scripts/check-doc-size.mjs`, `check-project-state.mjs` and `check-doc-links.mjs` run in `build-and-test`; the link check
covers `HANDOVER.md`, `CLAUDE.md`, `AGENTS.md`, `docs/CURRENT_STATE/`, `docs/handover/`, `docs/release/` and `docs/mobile/`.


## 6g. Restore-safe account deletion (P189)

The one invariant under test: **after a deletion is confirmed, no normal restore of any backup — even
one older than the deletion — leaves that identity active in a database that may serve.** Everything
below is synthetic; no test touches a hosted project.

Stack requirements (local; CI generates them, see `.github/workflows/ci.yml`): the edge runtime must
be started with `ERASURE_REGISTRY_URL`, `ERASURE_REGISTRY_TOKEN` (`supabase/config.toml`
`[edge_runtime.secrets]`), and the tests need `ERASURE_REGISTRY_KEY` and `P156_DB_CONTAINER` (the
stack's database container). `tests/db/global-setup.ts` starts the file-backed registry sink on the
function's address; without these variables the deletion suites are skipped or, through the function,
correctly refused (`503 deletion_unavailable`). After `supabase db reset` re-deactivate the cron jobs
and delete `%TEMP%/p189-erasure-registry-<port>.ndjson` (the database's receipts and the registry must
reset together — a registry that vanished while receipts remain is exactly what the gate refuses).

| Layer | File | Proves |
|---|---|---|
| format, integrity, sink contract | `tests/ops/erasure-registry.test.ts` (42) | strict parse; every kind of tampering/torn/duplicate/unsupported record is refused; idempotent append; the sink client only accepts a confirmed record for the record it sent |
| gate decisions | `tests/ops/restore-gate.test.ts` (13) | verdict → exit code; a stamp never authorises promotion alone; only hashes and integers reach SQL |
| workflow ordering | `tests/ops/account-deletion-core.test.ts` | registry append + confirmation precede the purge; unavailable/failed registry leaves nothing deleted |
| real database + real registry | `tests/db/p189_restore_safe_erasure.test.ts` (22) | R0 hazard (24 relations resurrect); R1/R4/R8 deleted accounts replayed away, live account byte-identical; R2 backup after (some) deletions; R3 idempotent; R5/R6 missing/empty/malformed/torn/tampered/wrongly-keyed registry refused and the image untouched; R7 unknown/already-gone entry harmless; registry **older than the backup** and operator-pinned head refused; stamp invalidated by a grown registry |
| deployed function + Auth | `tests/authorization/p189_deletion_restore_safety.test.ts` (15) | registry failure leaves the account pending with all data and a retry completes; the purge refuses before the record exists; receipt = registry record (SQL hash equals TS hash); operator-only surface; A cannot delete B; anonymous/stale/racing writes; no SQL/table/function text in any answer |
| existing deletion suites | `p152_*`, `p156_*`, `function_grants`, hostile-grant convergence | adapted to the recorded-erasure contract |
| full tooling drill | `P189_FULL_DRILL=1 pnpm test:db tests/db/p189_restore_safe_erasure.test.ts -t "full disaster"` | real `pnpm db:backup` → `scripts/p137/restore-drill.ts` with the gate as a required step; `--no-erasure-gate` fails loudly; mutation F refused |
| web | `tests/data/account-deletion-client.test.ts`, `tests/ui/account-deletion-copy.test.ts`, `tests/e2e/account-deletion-public.spec.ts`, `tests/e2e/authenticated/account-deletion.spec.ts`, `a11y.spec.ts` | lease-bound client, closed error vocabulary, public page without a session, real-browser deletion against the deployed function, no unsupported retention claim |
| native | `apps/mobile-spike/tests/unit/account-deletion.test.tsx` | same contract, confirmation friction, identity-change safety, journal/session/photo cleanup, fixed error copy |
| mutations | `node scripts/p189/mutation-proofs.mjs` | 15 mutants (restore without registry, verification skipped, user omitted from replay, wrong/live user replayed, second replay corrupts, record after success, A deletes B, anonymous endpoint, no barrier, native journal survives, raw SQL error shown, retention claim, session valid after delete, promote before postcheck) — each must be killed by a real assertion |

Commit before running the mutation harness: it patches tracked files and restores them with
`git checkout`.


## 6h. Request-body bound over the local gateway (P196C)

The `delete-account` function refuses a body over 4 KiB with `413` before parsing it. Through the
local stack (Kong → Edge Runtime 1.74.3) that refusal is only reliably *delivered* for bodies up to
about 16 KiB. Measured on one stack (60 requests per size, a raw `node:http` client, 4 s deadline):

| Body | Hung (no response in 4 s) |
|---|---|
| 4 097 B – 16 384 B, Content-Length or chunked | **0 of ~600** |
| 20 000 B | 1 of 60 |
| 24 576 B | 6–9 of 60 |
| 32 768 B / 49 152 B | 11 / 12 of 60 |
| 60 000 B | 14 of 25 |

What the layers show, and what they do not: Kong buffers a body above `client_body_buffer_size 8k` to a
temporary file and forwards it without logging any upstream error. The Edge Runtime logs `user body
write aborted` for each hang (88 hangs ↔ 88 log lines in one session), and Kong logs 499 only once
the client gives up. So the response is lost between the function's early answer and the gateway, in
the Edge Runtime; this is not the client (the body was fully handed to the socket), not
`Connection: close`/keep-alive (no difference with it, with a fresh socket, with Content-Length or
chunked), and not Kong failing to reach the function. Not established: whether the function draining
the body before answering would remove it — that would change production code for a local-gateway
behaviour and was deliberately not tried. A hosted gateway is not measured here.

Consequences for the suites (`tests/authorization/p156_account_deletion_trust_boundary.test.ts`,
`tests/authorization/p152_account_deletion_attacks.test.ts`, helper `tests/db/lib/bounded-post.ts`):

- **Deterministic tier (≤ 8 KiB, half the threshold):** exactly 4096 B reaches password handling
  (`403 reauthentication_failed`, or `401` for the publishable key), 4097 B and 8 KiB are `413`, with
  an explicit Content-Length and chunked. The exact-limit case is what keeps a "block every request"
  regression from passing.
- **Spooled tier (24 KiB):** `413`, or a transport failure that arrives only **after** the whole body
  was handed over (`bodyFlushed`) within a 5 s deadline. A transport failure alone proves nothing; the
  test also asserts the account exists, has no pending deletion and its owned rows are byte-identical,
  and that the function still answers afterwards. A client that gives up before sending is a violation.
- Every request has an explicit per-request deadline (`AbortSignal.timeout`) on a fresh connection;
  the vitest 20 s timeout is no longer the bound.
- State digests exclude `portfolio_recompute_queue` and `portfolio_snapshots`: the
  `m12-recompute-snapshots` cron job rewrites them every minute, independent of any request.
- `tests/db/bounded-post.test.ts` pins the helper's classification against a local server (no stack).

Reproduce: `docker logs` the stack's `supabase_edge_runtime_*` and `supabase_kong_*` containers while
POSTing a 24 KiB body to `/functions/v1/delete-account` in a loop. Do not `docker restart` a single
stack container to get a "cold" run: Kong keeps the old upstream address and answers 502/hangs for
reasons unrelated to this.

## 6i. UI quality suite: route matrix, shell, PWA (P202)

Four specs run against the placeholder-backend preview build with a synthetic session
(`tests/e2e/support/fake-session.ts`) and a network-boundary backend stand-in
(`tests/e2e/support/generic-backend.ts`). No database, no Docker.

| Spec | What it pins |
|---|---|
| `p202-route-matrix.spec.ts` | 26 private routes × `empty` / `error` / `expired` × 320 / 390 / 768 / 1440 px: exactly one visible `<h1>`, a `<main>`, no horizontal overflow, no axe violation at WCAG 2.2 AA, and an expired session lands on `/login`. 312 cells. |
| `p202-shell-dialog.spec.ts` | Skip link, route announcement and tab title, offline notice, and the shared `Sheet` dialog on a 320×420 screen (inside the viewport, focus trapped, Escape closes and restores focus, one exposed close control). |
| `p202-pwa.spec.ts` | Manifest identity and icon pixel sizes match what the manifest claims; with the shell precached, a refresh offline still opens the app. |
| `tests/ui/form-control-font-size.test.ts` | Source guard: every text-entry control is `text-base` below `md` (iOS Safari zooms on focus below 16px). |

Run: `PLAYWRIGHT_PREVIEW_PORT=<free port> pnpm exec playwright test p202- --project=desktop-chromium`
(P210: the same specs also run on `desktop-webkit` — every width — and `mobile-iphone` — the
device-native width; see "WebKit, and what it cannot tell you" below.)
(needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` set to any placeholder; the
`desktop-chromium` project is required because viewports are set per cell).

What this is not: axe finds a fraction of real accessibility barriers, and this matrix runs against
empty or failing data (realistic rows are `p210-realistic-data.spec.ts`, below). It is a regression net, not a WCAG conformance claim. A
screen-reader pass, a real-iPhone pass and realistic-data layout checks remain manual
(docs/DESIGN_SYSTEM.md §9, §8 above).

### Realistic data (P210)

`p210-realistic-data.spec.ts` renders the same bundle with deterministic realistic rows from
`tests/e2e/support/realistic-backend.ts` (a network-boundary stand-in that answers in the exact wire
shapes `src/data/*` parses — money as text, `.single()` as an object, `.maybeSingle()` as a one-row
array): a 600-holding portfolio paged by keyset, long Pokémon and set names, raw / graded / sealed,
fresh / stale / manual / missing prices, eight-figure and beyond-2^53 amounts, seven lots in mixed
currencies, purchase and history ledgers with voided entries, a 2.5 s slow read, and a failing
dashboard summary or portfolio list. Per cell at 320 / 768 / 1440 px (the iPhone project runs 320 only):
one visible `<h1>`, no page overflow, no text laid out past the right edge outside a deliberate
scroller, no `NaN`/`undefined` leakage, no axe violation at WCAG 2.2 AA. Amounts are shown, never
asserted as correct totals: it is a layout and accessibility net, not a financial oracle.

Defects it found on first run, all fixed: a 15-digit total overflowed the page at 320 px
(`MoneyDisplay` `lg`); voided purchase and history rows were faded with `opacity-60/70`, taking
secondary text to ~2.3:1 (below AA); the "Voided" badge sat inside a truncating element and was
ellipsised away by a long retailer name; the chart library's attribution link was focusable inside an
`aria-hidden` container.

### WebKit, and what it cannot tell you (P210)

The first WebKit run of the P202 matrix failed for three reasons, none of them an application defect:

| Symptom | Cause | Handling |
|---|---|---|
| error-state cells never settled | After first load the service worker controls the page, and WebKit's `page.route()` does not see requests it forwards, so retries reached the real (absent) backend | `serviceWorkers: 'block'` in the specs that mock the network; `p202-pwa.spec.ts` keeps the worker |
| skip link not focused by `Tab` | WebKit's Tab order skips links by default (macOS Safari needs Option+Tab, iOS needs Full Keyboard Access) | the WebKit run focuses the link and asserts what activating it does |
| offline reload fails with "WebKit encountered an internal error" | Playwright's WebKit cannot navigate under `setOffline(true)` | the offline reload is Chromium-only; the precache contents are asserted on every engine |

`desktop-webkit` is the desktop Safari engine without mobile emulation, restricted by file name to
`p202-*` and `p210-*` specs. Desktop-browser emulation is not a physical-iPhone result:
`PHYSICAL_IPHONE_GATE` stays deferred.

Failed reads are retried by react-query (default 3, roughly 7 s of backoff), so the error state of a
page appears several seconds after the request first fails; the matrix waits for it. A failing
backend is therefore a long skeleton before an error, not an instant error — see
`PageLoading`/`PageUnavailable` in `src/ui/PageState.tsx`.
