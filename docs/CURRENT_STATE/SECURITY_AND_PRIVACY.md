# Security and privacy — current state

This page records the security issues and privacy checks relevant to the recorded release.
The [security model](../SECURITY.md) defines the access boundaries. The
[deletion data map](../security/P189_DELETION_DATA_MAP.md) explains what an account deletion covers.

## Open findings in the RELEASED product (Production, `d8682e0`)

- **P130-19** concerns client `Number(bigint)` on money writes. The fix is in the integrated
  development line through P164 and P188. The recorded production web SHA still predates that fix.
- **P130-08** concerned a missing enforced deployment gate. P193 recorded the required CI checks
  and manual release workflow. The [release checklist](../release/PRODUCTION_RELEASE_CHECKLIST.md)
  still requires verification of the settings and CI evidence for the specific release.
- The P197 checklist records the legacy secret-shaped environment value as resolved and the
  replacement environment entries as present. See the dated evidence in the
  [release checklist](../release/PRODUCTION_RELEASE_CHECKLIST.md#p197-evidence-2026-10-04--backend).
- The repository is public by owner choice (D-190). The older [integration audit](../release/P188_INTEGRATION_MATRIX.md)
  records the branch-history findings at the time of that audit.

## P130 items taken up in P191 (development RC, PR #113)

Record: [docs/security/P191_SECURITY_BOUNDARY_CLOSURE.md](../security/P191_SECURITY_BOUNDARY_CLOSURE.md); decision D-191.
This is the original P191 review. P197 later applied the database portion on the hosted project.
The recorded web build still predates the integrated frontend changes.

- **P130-13** direct-edit ledger grants — **CLOSED in the RC**: a write gate trigger on the five ledger
  tables refuses direct client writes; ten INVOKER writers announce themselves; grants unchanged.
- **P130-14** private `sealed_products` id oracle / pin — **CLOSED in the RC** (ownership trigger; `id`
  no longer client-insertable).
- **P130-20** password change — **OWNER_ACTION_REQUIRED**: local `secure_password_change = true`, tested;
  at the time, it still needed to be enabled on the hosted project. P195 subsequently recorded both hosted Auth settings as enabled.
- **P130-26** raw technical errors — **CLOSED** (closed vocabulary; static audits web + native).
- **P130-29/-30** CI and model supply chain — **PARTIALLY_CLOSED**: runners/pnpm pinned, bounded model
  download, Android ONNX runtime was floating (`latest.integration`) and is pinned, `onnxruntime-node`
  NuGet install stopped; no upstream attestation, Supabase images/Playwright browsers version-pinned only.
- **P130-36** advisories — reviewed; none reachable in a shipped artefact.
- **P130-09** — **CLOSED**: all typed-input forms defer an automatic reload.

## Account deletion — restore-safe (P189), proven in Production (P197B), supersedes P156

- **P197B (2026-10-09):** one real Production deletion of a synthetic non-admin account passed every proof (200 deleted; stale tokens and re-login refused; registry seq 0 → 1 with a verified HMAC chain; restore of the pre-deletion backup with the live registry replays the erasure, `PROMOTABLE`; drill 20/21 with only the documented cron limitation). `PRODUCTION_REGISTRY_STORAGE_READY=yes`. Still open: provider retention facts, the in-place-restore plan, off-machine copies are owner-attested only. Record: [`docs/release/P197B_PRODUCTION_DELETION_PROOF.md`](../release/P197B_PRODUCTION_DELETION_PROOF.md).

- **P189** (`security/p189-restore-safe-account-deletion`, on the exact P188 candidate) integrates the
  P152/P156 deletion work *selectively* and closes the restore resurrection: the erasure is recorded in
  an off-backup registry **before** anything is destroyed (enforced by the database), a restored database
  must pass the erasure gate before it serves, web and native call one backend contract, and a public
  `/account-deletion` page exists. Record: [`docs/release/P189_ACCOUNT_DELETION.md`](../release/P189_ACCOUNT_DELETION.md);
  decision D-189; operator procedure [`docs/security/RESTORE_RUNBOOK.md`](../security/RESTORE_RUNBOOK.md);
  data scope [`docs/security/P189_DELETION_DATA_MAP.md`](../security/P189_DELETION_DATA_MAP.md).
  `audit/p156-account-deletion-security-recovery` is `SUPERSEDED_BY_P189` (kept as evidence, not merged).
- **Still owner decisions / gates, stated rather than hidden:** where the production registry lives and
  its credentials (`PRODUCTION_REGISTRY_STORAGE_READY=yes` since P197B — a missing or mismatched credential still refuses every deletion);
  the hosted project's backup/PITR/log settings (`PROVIDER_RETENTION_VERIFIED=no`); the hosted
  **in-place restore** cannot be isolated, so the runbook's two options need an owner choice; the
  completion time of an e-mailed deletion request; whether a hash of a deleted account id is acceptable
  personal-data handling. None of these is invented or promised in the product copy.
- (Historical, P189) not deployed, not pushed, hosted database untouched. Since then the four P189 migrations
  (`20261002120000`…`20261002130000`) were applied to Production by P197; the in-app deletion UI is still not released.

## Toolchain / access findings (P159, P160) still relevant

- Stitch MCP access fails authentication (no dynamic client registration) — needs a real key
  registered outside chat.
- The Cloudflare MCP connector has no Pages tools; Pages settings must be changed by the owner in the
  dashboard.
- `docs/toolchain/p159/TOOL_CAPABILITY_MATRIX.md` exists only on `docs/p159-toolchain-audit`.
