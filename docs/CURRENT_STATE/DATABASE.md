# Database — current state

Use this page to compare migration counts from releases and candidates. The
[data model](../DATA_MODEL.md) describes ownership and schema rules.
[Development](../DEVELOPMENT.md) covers applying migrations and the [restore runbook](../RESTORE_RUNBOOK.md)
covers recovery and promotion.

## Released

The P197 rollout applied migrations 105–114. The last recorded hosted count is **114**, with
`20261002140020_p191_privilege_baseline` last. The old web release at `d8682e0` was built against
DB104 and remains the recorded production frontend.
See the [backend rollout](../release/P197_PRODUCTION_BACKEND_ROLLOUT.md) and
[handover](../../HANDOVER.md).

The branch table below uses 104 as the historical starting count. Verify the migration list
against the exact commit or database you are working with.

## Migration counts in the historical candidate branches

Each row shows the count for that branch at the time of the comparison. The last column gives the changes over the earlier DB104 release.

| Branch | Local count | What it added over 104 |
|---|---|---|
| `fix/p149-auth-refresh-failure-recovery` | 106 | +2, inherited from P148 (not authored by P149 itself) |
| `fix/p151-scanner-reliability-performance` | 104 | +0 (scanner-only change, no schema) |
| `security/p189-restore-safe-account-deletion` | **111** | +4 on the P188 line (107): `20261002120000_p189_account_deletion.sql`, `…120010_p189_pending_deletion_write_barrier.sql`, `…120020_p189_purge_verifies_completion.sql` (P152/P156 SQL, re-timestamped) and `20261002130000_p189_restore_safe_erasure.sql` (new). No duplicate timestamps. |
| `audit/p156-account-deletion-security-recovery` (`SUPERSEDED_BY_P189`) | 107 | +3: `20260920120000_p152_account_deletion.sql`, `20260920140000_p156_pending_deletion_write_barrier.sql`, `20260920150000_p156_purge_verifies_completion.sql` |
| `fix/p157-safe-exact-export-pipeline` | 104 | +0 (export-only change, no schema) |
| `fix/p163-integrated-ci-secret-gate` | 104 | +0 (CI/build-tooling only, no schema) |
| `feat/p173-native-integration-recovered` | 105 | +1: `20260926120000_p173_search_cards_stable_paging.sql` |
| `feat/p175-native-financial-write-flows` | 107 | +2 copied verbatim from the P144 worktree, +1 from P173 (its ancestor) |
| `test/p177-native-financial-runtime` | 107 | +0 over P175 (client/test-infra fix only; confirmed via a fresh `supabase db reset`) |
| `feat/p178-dark-native-ui` | 107 | +0 over P177 (UI/design-token change only) |
| `test/p179-dark-ui-finish-gate` | 107 | +0 over P178 (splash-plugin + token-consistency fix only) |
| `feat/p180-native-financial-reliability` | 107 | +0 over P179 (FX-write client module, pending-write journal, tooling fixes — no schema change, confirmed via a fresh `supabase db reset`) |
| `feat/p181-native-device-accessibility-performance-gate` | 107 | +0 over P180 (UI/accessibility fixes only) — **current tip of the native lineage, 2026-09-27** |
| `test/p165-p164-independent-release-verification` | 106 (one measured run) / 104 (a second stack, per the file's own flagged inconsistency) | Independent verification run — see `docs/handover/STATE_RECONCILIATION.md` for the discrepancy note |

**Do not average, sum, or otherwise combine these counts.** If you need a real integrated count,
merge the specific branches you intend to release together and count the result — don't infer it
from this table.

## Decision IDs used by those candidate branches

At the earlier comparison point, `docs/DECISIONS.md` on `main` ended at **D-133**. Several unmerged branches continued the sequence
differently:

- `fix/p157-safe-exact-export-pipeline`: next sequential id, **D-134**.
- `fix/p163-integrated-ci-secret-gate`: **D-163** (prompt-number-as-id).
- `fix/p151-scanner-reliability-performance`: **D-151** (prompt-number-as-id).
- `test/p165-p164-independent-release-verification`: **D-165** (prompt-number-as-id).
- `feat/p173-native-integration-recovered`, `feat/p175-native-financial-write-flows`,
  `design/p174-…`, `fix/p167-…`, `fix/p169-…`, `test/p177-…`, `feat/p178-…`, `test/p179-…`,
  `feat/p180-…`, `feat/p181-…`: still at **D-133** (none of the P177–P181 phases' own output files
  report a new decision entry either; not independently re-checked file-by-file by P183 — verify
  before relying on this if it matters for an integration).

Two different conventions (sequential continuation vs. prompt-number-as-id) were used across
parallel branches without coordination. **Whoever integrates these branches must renumber the
decision IDs to avoid collisions** before merging more than one branch that added a decision.
This is a real, unresolved integration hazard, not a documentation artifact — see
`docs/handover/STATE_RECONCILIATION.md`.

## P188 release candidate: one integrated line, 107 migrations

`release/p188-cross-platform-rc` is the first local line that carries more than one candidate's
schema. Its migration set is the released 104 plus exactly three files, none duplicated:

| Migration | Origin | Notes |
|---|---|---|
| `20260918120000_p144_financial_boundary_semantics.sql` | P144, via P148/P149 and the native lineage | byte-identical in P149, P164 and P188 (blob hashes compared) |
| `20260918120010_p144_privilege_baseline.sql` | same | same |
| `20260926120000_p173_search_cards_stable_paging.sql` | P173 (native catalog paging) | native only; additive |

Merging P164, P163 and P165 added **no** migration. P189 adds four (above): the three deletion migrations are
the P152/P156 SQL re-timestamped after `20260926120000` (they had never been applied anywhere), and
`20261002130000` is new (erasure state, receipts, the operator-only restore gate). See
`docs/release/P189_ACCOUNT_DELETION.md`.

Verified on a fresh isolated stack: all 107 apply from an empty database (twice, once more by
`supabase db reset`), `scripts/grant-audit.sql` passes, and the hostile-grants convergence step
passes. The hosted project was still at DB104 during that rehearsal. P165 tested the released frontend
against DB106 and found it compatible. P197 later applied the integrated migrations through DB114.

Edge Functions changed relative to released (deploy later, in this order after the migrations):
`search-prices` (+ new `_shared/price-observations.ts`) and `_shared/tcgdex.ts`, which `ingest-prices`
and `sync-catalog` also bundle.
