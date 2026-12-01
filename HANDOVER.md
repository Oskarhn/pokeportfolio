# PokePortfolio — Current Handover

Start here for the last recorded production release, the development branch and the checks still
open. Use the [documentation index](docs/README.md) to find the specification or runbook that
governs your work. [PROJECT_STATE.json](docs/PROJECT_STATE.json) records the matching SHAs,
migration counts and candidate pointers.

The [handover archive](docs/handover/README.md) preserves the record as it stood at each milestone.
Use the [reconciliation notes](docs/handover/STATE_RECONCILIATION.md) if an old status conflicts
with this page.

## 0. Authority and reading order

Read this file, then check [PROJECT_STATE.json](docs/PROJECT_STATE.json) for exact identifiers.
The [map in §16](#16-canonical-documentation-map) identifies the specification that owns each
topic. Check the actual branch and release evidence before relying on an older milestone report.
An unmerged candidate report establishes only what was tested in that candidate.

---

## 1. Production state — **web `d8682e0` + backend DB114 (P197); `main` is newer**

| Surface | Last recorded state |
| --- | --- |
| Web frontend | `d8682e0`. P197, P197D and P197B left it in place. |
| Database | 114 applied migrations, ending at `20261002140020_p191_privilege_baseline`. |
| Edge Functions | `delete-account` v1, `search-prices` v11, `fetch-fx-rate` v9, `ingest-prices` v9 and `sync-catalog` v13. P197 left `redeem-invitation` and `ingest-fx` unchanged. |
| Frontend release gate | The recorded P197B verdict was `READY_FOR_P198_FRONTEND_RELEASE=yes`. Run the [release checklist](docs/release/PRODUCTION_RELEASE_CHECKLIST.md) for the SHA you intend to deploy. |

**P197B, October 9.** One synthetic non-admin account was deleted in production. Its existing
access token, refresh token and password sign-in were refused. The erasure registry advanced
from 0 to 1 and its HMAC chain verified. Restoring the pre-deletion backup with the live registry
replayed the erasure and preserved administrator data. The restore drill passed 20 of 21 checks,
with the documented cron exception. Off-machine copies are owner-attested and still lack
independent hash verification. The authenticated graded and sealed valuation check remains open.
The [P197B proof](docs/release/P197B_PRODUCTION_DELETION_PROOF.md) records the exact outputs,
backup reference and operator follow-ups.

**P197D, October 8.** Browser requests to `search-prices` and `fetch-fx-rate` were blocked at CORS
preflight. The backend-only update returned a readable response for the permitted origin and
withheld the CORS header for a disallowed origin. An authenticated POST returning a price was
outside that check. See the [deployment record](docs/CURRENT_STATE/RELEASE_AND_DEPLOYMENT.md).

**P197, October 4.** Supabase moved from DB104 to DB114. The backup restored to a disposable
database with 18 of 19 checks passing and the documented cron exception. Finance diagnostics and
the grant audit passed after the migrations. The [backend rollout](docs/release/P197_PRODUCTION_BACKEND_ROLLOUT.md)
records the exact migration and function versions.

**P194, October 3.** PR #113 integrated the cross-platform development line into `main` at
`b26fcf249e2254570672daee3756779339664e04`. Its three required CI jobs and a dry run of the
production workflow passed. The [merge record](docs/release/P194_MAIN_MERGE.md) records the
evidence. The hosted backend was still DB104 on that date.

**P195 rehearsal.** The [backend rehearsal](docs/release/P195_BACKEND_RELEASE_REHEARSAL.md)
records the local DB104 to DB114 drill, the production and test registry setup, and the two hosted
Auth settings verified at the time. The [erasure registry record](docs/security/P195_ERASURE_REGISTRY.md)
describes the Worker and Durable Object.

See [security and privacy status](docs/CURRENT_STATE/SECURITY_AND_PRIVACY.md) for open findings
against the recorded release.

---

## 2. Current unreleased candidates — **not released**, do not confuse with §1

PR #113 brought P188, P189, P191 and the P193 release controls into `main`. Production frontend and
backend versions are tracked independently in §1. P197 later deployed the backend portion. The
recorded production frontend still predates the integrated web work.

| Line | What it contributed | Where to verify |
| --- | --- | --- |
| P190 and P194 | Cross-platform development merge with 114 migrations | [P194 merge](docs/release/P194_MAIN_MERGE.md) |
| P188 | Native build profiles, identity and exact-money handling, exports, scanner and Price Check | [Candidate record](docs/release/P188_RELEASE_CANDIDATE.md) and [integration matrix](docs/release/P188_INTEGRATION_MATRIX.md) |
| P189 | Restore-safe deletion across web, native and the backend | [Deletion implementation](docs/release/P189_ACCOUNT_DELETION.md) and [P197B proof](docs/release/P197B_PRODUCTION_DELETION_PROOF.md) |
| P191 | Ledger write gate, sealed-product ownership and privilege baseline | [Security closure](docs/security/P191_SECURITY_BOUNDARY_CLOSURE.md) |
| P193 | Required CI on the release commit and a separate, manual deployment | [Deployment policy](docs/release/P193_MAIN_AND_PRODUCTION_POLICY.md) and [release checklist](docs/release/PRODUCTION_RELEASE_CHECKLIST.md) |

When recreating one of the ten ledger writers, keep `perform set_config('app.ledger_write', 'rpc', true)`.
The database audit and tests depend on that marker.

[PROJECT_STATE.json](docs/PROJECT_STATE.json) lists the candidate and superseded branches. The
[integration matrix](docs/release/P188_INTEGRATION_MATRIX.md) records patch and file comparisons
between the former native and web tracks. Branch dates alone did not establish which fixes were
present.

---

## 3. Repository / branch state

Use `git fetch origin` and `git log -1 origin/main` to identify the development baseline. Use
`/build-meta.json` and the release evidence to identify the web build in production. The local
checkout can lag either of them.

PR #130 merged the P203 local-target guard in `3065bde`. Destructive test suites abort when pointed
at a hosted target. See [Testing §9.1](docs/TESTING.md#91-destructive-suites-only-run-against-a-local-stack-p203)
for the supported local targets and the guard's coverage.

The [branch pruning plan](docs/CURRENT_STATE/BRANCH_PRUNING_PLAN.md) records the historical branch
classification. Verify branches and pull requests in GitHub before using that plan to change them.

---

## 4. Backend and migrations

Authoritative schema/lifecycle rules: [docs/DATA_MODEL.md](docs/DATA_MODEL.md). Migration
process rules: [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md). The recorded production backend is at 114 migrations. The [database status](docs/CURRENT_STATE/DATABASE.md)
explains the 104, 107 and 111 counts in older candidate records.

Before applying **any** migration to a database holding real data, run `pnpm db:backup` and
require it to print `BACKUP_COMPLETE` (hard rule, `CLAUDE.md`). Restore is validated only through
the dedicated runbook ([docs/RESTORE_RUNBOOK.md](docs/RESTORE_RUNBOOK.md)), never a plain `psql`
replay (P130-07).

**Docker policy** (full detail: [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) §4): stop this
session's own containers, attempt one graceful Docker Desktop quit, verify it worked. Docker
should not sit running for days unneeded — but **do not repeatedly force-kill Docker/WSL after a
failed graceful quit if doing so risks stale socket state.** A real incident (P181) shows why: a
prior forced kill left a stale `.sock`/`.sock.stale` pair that blocked Docker Desktop from
launching at all on the next session until the owner intervened manually. One force-kill attempt
after a failed graceful quit is normal; if you see signs of a prior forced-shutdown artifact,
leave Docker idle instead of retrying the kill loop.


---

## 5. Authentication / identity

The released auth model is unchanged since P141. The P188 candidate adds the P143/P145/P146/P147/P148/P149
hardening (identity-keyed authenticated subtree, identity leases on in-flight writes, a failed credential
refresh is not an identity change, password change bound to the form's user, exact bigint money
transport — D-134, D-136, D-137, D-139, D-140), which closes **P130-19** in that line (still open in
Production, §1). See [docs/SECURITY.md](docs/SECURITY.md) for the trust-boundary model (unchanged) and
[docs/CURRENT_STATE/SECURITY_AND_PRIVACY.md](docs/CURRENT_STATE/SECURITY_AND_PRIVACY.md) for what stays open.

---

## 6. Financial model

No invariant, formula or term has changed since P141/D-133. Authoritative:
[docs/FINANCIAL_MODEL.md](docs/FINANCIAL_MODEL.md) (worked examples in §8 are the test fixtures).
The native financial-write layer (P175–P180, device-verified, real EUR sale DB-confirmed) implements the
**existing** web semantics and FX contract (§7 of FINANCIAL_MODEL.md); it introduces no money rule. The
P188 candidate also carries the P144 financial-boundary migrations and the exact decimal-string money
transport (D-135, D-137). All of it is **local, unmerged, and not reviewed for release**.


---

## 7. Scanner / recognition

- Released scanner content id: `f25fc05d569b7cca` (§1), unchanged by any local candidate and re-verified in P188.
- P151 (scanner reliability hardening; OCR-worker leak P130-10, latest-scan-wins, visual-only never HIGH) is in
  the P188 candidate — zero index/model/threshold changes, zero migrations.
- Native (Android) card recognition: on-device OCR + visual embedding over this same index, device-verified and hardened in P182/P184 (local only; see §9). Detail:
  [docs/CURRENT_STATE/NATIVE_MOBILE.md](docs/CURRENT_STATE/NATIVE_MOBILE.md) — do not assume it
  has been run on a real device or emulator without checking that file's citations.
- Re-research before touching scanner internals: [docs/SCANNER_RESEARCH.md](docs/SCANNER_RESEARCH.md).


---

## 8. Price Check

Raw Price Check on the hardened scanner (P153/P161/P164: read-only, one confirmed variant per price, a
response the transport had to rewrite is refused — D-153, D-161, D-164) and the native catalog + Price Check
(P169) are both in the P188 candidate. **Graded-card pricing remains `PARTIAL_NO_AUTHORIZED_PROVIDER`** — no
paid grading-price source is authorized (`docs/COST_POLICY.md`); treat any graded price in a native build as
provisional.

---

## 9. Native mobile

Full detail: [docs/CURRENT_STATE/NATIVE_MOBILE.md](docs/CURRENT_STATE/NATIVE_MOBILE.md). The React Native /
Expo app is a **local-only track**, never released, never pushed. Lineage P173 → P175 → P177 → P178 →
P179 → P180 → P181 → P182 → P184 → P185 → P186 → P187, now carried by the P188 candidate.

- **Android (P186, preserved in P188):** App Bundle arm64-v8a + x86_64 (63.9 MB delivered to arm64),
  R8 and resource shrinking, unused ML Kit scripts excluded, scanner prewarm (cold photo → result
  3.6 → 2.3 s), exact scanner index `f25fc05d569b7cca`, 0 image egress, finance writes (NOK and EUR with
  FX, database-verified), dark UI. arm64 is packaged but proven only statically.
- **iOS (P187, preserved in P188):** `IOS_SOURCE_READY=yes`, `IOS_CONFIG_READY=yes`,
  `IOS_JS_BUNDLE_READY=yes`, **`IOS_RUNTIME_VERIFIED=no`** — nothing was built with Xcode or run on Apple
  hardware. Risks carried forward, none closable without a Mac: **R1** ONNX Runtime `install()` under the
  New Architecture, **R2** ML Kit iOS size (five script pods), **R3** Keychain survives uninstall,
  **R4** Apple-silicon simulator OCR, **R5** Skia postinstall, **R6** Xcode scene lifecycle, **R7** LAN
  App Transport Security behaviour. [docs/mobile/P187_IOS_READINESS.md](docs/mobile/P187_IOS_READINESS.md),
  [runbook](docs/mobile/IOS_BUILD_AND_DEVICE_RUNBOOK.md).
- **Build profiles (P188):** `LOCAL_DEV`, `LOCAL_RELEASE_TEST`, `PRODUCTION_RELEASE`. The AAB and the
  iOS config are **not store-ready**: placeholder ids (`invalid.pokeportfolio.spike…`), a local backend,
  local cleartext / ATS keys and the debug keystore. `PRODUCTION_RELEASE` takes identity, backend and
  signing from the build environment and refuses to build without them; no real value is committed.
  The fields the owner must choose first: [docs/mobile/BUILD_CONFIGURATION_PROFILES.md](docs/mobile/BUILD_CONFIGURATION_PROFILES.md) §4.
- **Shared code:** the native app imports the web `src/` data layer through `@shared`, so the P164
  merge changed what native runs (exact decimal-string money transport). P188 re-ran the native
  unit, backend and release-APK smoke on the merged tree (RC doc §4).
- **Still open, do not overstate:** a TalkBack pass on a real device; arm64 / physical device;
  JPY as an on-device purchase; release of the integrated in-app deletion UI (§12); the final app icon and native navigation decision; graded-card pricing `PARTIAL_NO_AUTHORIZED_PROVIDER`.


---

## 10. Web application

The recorded production web build remains at `d8682e0`. The integrated development tree includes
P164 identity and money hardening, exact exports, scanner changes and Price Check (§5, §7, §8). Architecture:
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Product scope/non-goals: [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md)
(frozen — see [docs/PLANNING_FREEZE.md](docs/PLANNING_FREEZE.md)).

---

## 11. UI / design

Stitch-generated design exploration (P168 → P171 owner review → P174 owner decision pack, 24
audited screens) led to a real owner decision: **P178 implemented DARK_FIRST_UTILITY_STRUCTURE_
FOIL_IDENTITY** — a deliberate hybrid (Utility's native structure/lists/forms/navigation, Foil's
dark graphite-and-brass palette and card-art treatment), not a straight pick of one P174 option.
This is real product code (§9), not design-only exploration anymore — a 22-token theme system and
a 45-component UI kit, device-verified across P178–P181. **Still undecided:** the final app icon
and the N1/N2 navigation structure (§9). Stitch MCP access has a history of authentication
failures (P159/P160) — verify it works before assuming it's usable in a new session. Visual
direction ownership and conventions: [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) (native's own
token/component system is documented in `docs/CURRENT_STATE/NATIVE_MOBILE.md`, not yet promoted
into this canonical file — a good candidate for the next integration pass).


---

## 12. Privacy / account deletion

Account deletion is **restore-safe** (P189; in `main` since P194; backend live in Production since P197 and **proven end to end by P197B**, 2026-10-09 — [proof record](docs/release/P197B_PRODUCTION_DELETION_PROOF.md); the in-app deletion UI ships with the next web release). Record:
[docs/release/P189_ACCOUNT_DELETION.md](docs/release/P189_ACCOUNT_DELETION.md); decision D-189; operator
procedure [docs/security/RESTORE_RUNBOOK.md](docs/security/RESTORE_RUNBOOK.md) (read it before any restore);
data scope [docs/security/P189_DELETION_DATA_MAP.md](docs/security/P189_DELETION_DATA_MAP.md).

- **Invariant:** after a deletion is confirmed no normal restore leaves that identity active in a database
  that serves. The restore resurrection P156 left open was reproduced first (24/24 account-owning relations
  came back) and is closed by: the erasure recorded in an **off-backup registry before anything is
  destroyed** (the database refuses to purge otherwise), a hash-chained/HMAC-signed registry, the
  `restore-gate` replay (`verify | apply | postcheck | promote-check`), and a restore drill that fails
  without the gate. **NEVER PROMOTE A RESTORED DATABASE BEFORE THE ERASURE GATE PASSES.**
- **Surfaces:** web Profile → Delete account (identity-lease based), native Profile → Delete account (same
  backend contract, plus journal/session/photo cleanup), public `/account-deletion` page (no retention
  period, only the contact the Privacy page already published).
- **Owner gates (not hidden):** production registry storage and credentials are **ready and proven** (`PRODUCTION_REGISTRY_STORAGE_READY=yes`, P197B; a missing or mismatched credential still fails closed with `503 deletion_unavailable`); hosted backup/PITR/log settings
  (`PROVIDER_RETENTION_VERIFIED=no`); the hosted **in-place restore** cannot be isolated (provider
  documentation) — runbook §5; completion time of an e-mailed request; legal view of a hashed id.
- `audit/p156-account-deletion-security-recovery` is `SUPERSEDED_BY_P189`. P156's privacy-policy draft and
  store worksheets were **not** imported (they assert unverified provider facts).

---

## 13. Deployment / CI

Full detail: [docs/CURRENT_STATE/RELEASE_AND_DEPLOYMENT.md](docs/CURRENT_STATE/RELEASE_AND_DEPLOYMENT.md).
The CI-gated Production deploy (P163) is **in the P188 candidate, not in Production**. It runs only for
a push to `main`, needs `build-and-test` and `db-tests`, reads public build values from repository
secrets (not variables) and refuses to build without a hosted origin and a publishable key. It becomes
the live path only after the owner's Cloudflare and secrets steps
([docs/security/RELEASE_PREFLIGHT_P163.md](docs/security/RELEASE_PREFLIGHT_P163.md) Part A), so P130-08
is partially closed. P188 also lets a push to `release/**` run the validation jobs (never the deploy).
Native test suites are not in the workflow. Conventions (unchanged): [docs/GIT_WORKFLOW.md](docs/GIT_WORKFLOW.md).

---

## 14. Current blockers and known risks

Owner-only actions, most urgent first:

1. **Branch protection on `main`** (not applied; the repository is public by choice, §1): require a
   PR and the `build-and-test` and `db-tests` checks, block force-push and deletion —
   `GIT_PUBLICATION_PLAN.md` §5.
2. **Rotate the Supabase key** implicated by the secret-shaped `VITE_SUPABASE_URL` Actions variable,
   delete the old `VITE_*` variables, create the four secrets (P163 Part A).
3. **Cloudflare Pages** dashboard check/change (production branch, auto-deploy off, previews) so the
   gated job is the only deploy path; then close or re-point PR #112.
4. **GitHub Actions capacity** — unverified; the first real push of `release/p188-cross-platform-rc`
   (after #1) answers it.
5. **Account deletion** (§12): registry storage and credentials are done (P197B). Open: the hosted backup/PITR/log facts and the in-place-restore plan; mark the old operator-token password-manager entry REVOKED; the off-machine copies are owner-attested only.
6. **Store identity and signing** (BUILD_CONFIGURATION_PROFILES §4): application id, bundle id, keystore,
   Apple team, version policy, hosted backend values, app icon, N1/N2.
7. **A real Mac and iPhone** for the iOS gates (§9 R1–R7); a physical Android device for arm64 and TalkBack.
8. **Open P130 items** the candidate does not close: -13, -14, -20, -26, part of -09, -29/-30 (matrix §8).
9. **Hosted rollout order** when the candidate is released: fresh `pnpm db:backup` (`BACKUP COMPLETE`),
   migrations 105–107, then the Edge Functions (`search-prices`, `ingest-prices`, `sync-catalog`), then the
   gated frontend deploy.

---

## 15. Next recommended work

Not a scope reopening ([docs/PLANNING_FREEZE.md](docs/PLANNING_FREEZE.md)):

**Next gate: P198** — release the current validated `main` frontend. Eligible, **not started, nothing deployed**; handoff in [P197B record §5](docs/release/P197B_PRODUCTION_DELETION_PROOF.md). Items below are the older plan; read them against §1.

1. Resolve §14 items 1–3, then push `release/p188-cross-platform-rc` and read its own CI run; fix real
   defects, never weaken a gate.
2. Review and, if accepted, release the P188 line in the §14 item 9 order.
3. Provider retention facts and the in-place-restore plan (§12). The P189 backend itself is live and proven (P197B).
4. Close the native gaps that need hardware (§14 item 7) and choose the store identity (item 6).
5. Close the remaining P130 items by deliberate design work, not as side effects.


---

## 16. Canonical documentation map

One authoritative file per concept. Do not duplicate; link instead.

| Concept | Authoritative file |
|---|---|
| Current release/candidate state, machine-readable | `docs/PROJECT_STATE.json` |
| Product scope, non-goals | `docs/PRODUCT_SPEC.md` |
| Every monetary formula/invariant | `docs/FINANCIAL_MODEL.md` |
| Schema, ownership, lifecycle | `docs/DATA_MODEL.md` |
| Stack and rationale | `docs/ARCHITECTURE.md` |
| Trust boundaries, RLS, secrets posture | `docs/SECURITY.md` |
| Zero-cost policy, service matrix | `docs/COST_POLICY.md` |
| Frozen scope/semantics | `docs/PLANNING_FREEZE.md` |
| Test strategy, mandatory gates | `docs/TESTING.md` |
| Environment, commands, migration rules | `docs/DEVELOPMENT.md` |
| Branch/PR/CI/merge conventions | `docs/GIT_WORKFLOW.md` |
| Phases and gates | `docs/ROADMAP.md` |
| Decisions expensive to reverse | `docs/DECISIONS.md` |
| Findings that changed a decision | `docs/RESEARCH.md` |
| External services: status/terms/failure strategy | `docs/API_SOURCES.md` |
| Workflow behaviour, E2E source | `docs/UX_FLOWS.md` |
| Visual direction, components | `docs/DESIGN_SYSTEM.md` |
| Scanner prep research | `docs/SCANNER_RESEARCH.md` |
| Unscheduled/rejected work | `docs/BACKLOG.md` |
| Pre-public-release gate | `docs/PUBLICATION_CHECKLIST.md` |
| Engineering record (real problems + resolutions) | `docs/PROJECT_JOURNAL.md` |
| Released changes | `CHANGELOG.md` |
| Native mobile current state | `docs/CURRENT_STATE/NATIVE_MOBILE.md` |
| Release/deployment current state | `docs/CURRENT_STATE/RELEASE_AND_DEPLOYMENT.md` |
| Database current state (per-candidate migration detail) | `docs/CURRENT_STATE/DATABASE.md` |
| Security/privacy current blockers | `docs/CURRENT_STATE/SECURITY_AND_PRIVACY.md` |
| Historical narrative, contradictions between old/new claims | `docs/handover/STATE_RECONCILIATION.md` |
| What's safe to push given repo visibility; publication plan | `docs/CURRENT_STATE/GIT_PUBLICATION_PLAN.md` |
| Branch-by-branch keep/archive classification | `docs/CURRENT_STATE/BRANCH_PRUNING_PLAN.md` |
| Release candidate: contents, verification, release order | `docs/release/P188_RELEASE_CANDIDATE.md` |
| What the candidate contains vs every local branch; P130 state; attribution audit | `docs/release/P188_INTEGRATION_MATRIX.md` |
| Native build profiles (local vs production), signing, owner-chosen fields | `docs/mobile/BUILD_CONFIGURATION_PROFILES.md` |


---

## 17. Historical archives

The pre-P176 `HANDOVER.md` (268,674 bytes, 3,433 lines) is preserved losslessly in
[`docs/handover/archive/`](docs/handover/README.md), split into three era-based files. See that
directory's `README.md` for the index and how to search it by prompt number or SHA. **Nothing in
the archive is authoritative for current state** — it exists so historical decisions, incidents
and test evidence are not lost, per [docs/GIT_WORKFLOW.md](docs/GIT_WORKFLOW.md)'s "repository
documents the project" principle.
