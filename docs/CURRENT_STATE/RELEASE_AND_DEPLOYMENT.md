# Release and deployment — current state

Use the [handover](../../HANDOVER.md) for the last recorded production SHA, database and function
versions. Use the [Git workflow](../GIT_WORKFLOW.md) for the rules on branches, pull requests and CI.

## Released state

Production's recorded frontend is `d8682e047b757f63673a63ac8185a4806d68cb98`. Its own
`/build-meta.json` reported a build time of `2026-09-18T08:22:20Z` in P159 and P160.
P197 later moved the hosted database from 104 to 114 migrations and updated Edge Functions.
The frontend SHA stayed the same during that rollout.
See the [P197 rollout record](../release/P197_PRODUCTION_BACKEND_ROLLOUT.md).

P197D fixed CORS for `search-prices` and `fetch-fx-rate` on October 8. P197B proved a production
deletion and restore replay the following day. The restore drill passed 20 of 21 checks, with the
documented cron exception. The [P197B proof](../release/P197B_PRODUCTION_DELETION_PROOF.md) gives
the scope and remaining checks.

## Repository visibility — PUBLIC_BY_OWNER_CHOICE

The owner chose a public repository in D-190. Branches, diffs, commits and Actions logs are
public. Keep credentials, production configuration secrets, real user data, signing material
and private backups out of them. The frontend bundle carries a project ref and publishable
client key by design. Follow the [push rules](../GIT_WORKFLOW.md) in the Git
workflow and the [publication plan](GIT_PUBLICATION_PLAN.md).

## Deployment-gate candidate: P163 (supersedes P142 + P160)

P163 combined the earlier deploy gate with a build-time check of Supabase public configuration.
It was recorded at `4f6be7bee4a69f6c5807c7ab58c7c61ad7bca53e`. At the time, GitHub Actions capacity
and Cloudflare's intended Pages settings still needed verification. P188 integrated the candidate.
P193 split deployment into a manual workflow, recorded the Cloudflare setting as disabled and
read back the required CI checks on main. See the
[deployment policy](../release/P193_MAIN_AND_PRODUCTION_POLICY.md) and
[release checklist](../release/PRODUCTION_RELEASE_CHECKLIST.md).

## Earlier build-variable incident

P159 found that a legacy Actions variable held a value shaped like a secret. P160 found no deploy that had consumed the variable.
The [incident runbook](../security/P160_SECRET_INCIDENT_RUNBOOK.md) records the original
containment procedure. The [P197 checklist](../release/PRODUCTION_RELEASE_CHECKLIST.md)
records the issue as resolved for that rollout.

## Development integration

P194 integrated the cross-platform development line through PR #113. CI passed on the merge
commit `b26fcf249e2254570672daee3756779339664e04` in run 37116493073. The manual workflow dry
run passed in run 37117692463. Use [handover §2](../../HANDOVER.md) for the integrated work,
[PROJECT_STATE.json](../PROJECT_STATE.json) for candidate pointers and GitHub for current branch
and pull-request status.

The remaining sections record earlier candidate and rehearsal states.

## P188 candidate record (October 2, 2026)

P188 brought the public build guard, the P130-19 money fix and the first iteration of the deploy
gate into one candidate. At the time the candidate remained local and native validation was
local-only. P193 superseded the original automatic deployment path. PR #112 was
`SUPERSEDED_BY_P163` in the integration record. The
[integration matrix](../release/P188_INTEGRATION_MATRIX.md) preserves the candidate's contents,
scan results, branch status and open work at that point.

## P195 backend rehearsal (October 3, 2026)

Production unchanged (web `d8682e0`, DB 104, functions v7/6/3/2/3/3). Erasure registry deployed on Cloudflare Workers Free (production empty, `-test` exercised) — [P195_ERASURE_REGISTRY.md](../security/P195_ERASURE_REGISTRY.md). Hosted Auth: *Secure password change* and *Require current password when updating* ON. Backend rehearsal (LOCAL_ONLY): [P195_BACKEND_RELEASE_REHEARSAL.md](../release/P195_BACKEND_RELEASE_REHEARSAL.md). Sequence steps 2–6 of [P192_PRODUCTION_RELEASE_SEQUENCE.md](../release/P192_PRODUCTION_RELEASE_SEQUENCE.md) are done except the owner items listed there (key rotation, `PRODUCTION_SUPABASE_*` secrets, function secrets, Production backup login).
