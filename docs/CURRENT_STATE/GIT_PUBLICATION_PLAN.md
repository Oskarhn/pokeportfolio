# Git publication plan

Use this record for the P190 publication plan and later branch protection changes.
The [handover](../../HANDOVER.md) tracks releases. The [Git workflow](../GIT_WORKFLOW.md) §13
governs pushes. [D-190](../DECISIONS.md) records the owner's decision to make the repository public.

## 1. Current repository state

GitHub reports `main` as the default branch and the repository as public by owner choice.
P194 integrated the P190 development line through PR #113. P203's local-target guard has since
merged through PR #130. The recorded production frontend SHA remains `d8682e0`.

P193 recorded branch protection and required CI. Verify settings and exact SHAs in GitHub before
a release. The plan below describes the earlier candidate state.

## 2. The release-candidate line

```
d8682e0 (released main, 104 migrations)
  └─ … native lineage P173 → P175 → P177 → P178 → P179 → P180 → P181 → P182 → P184 → P185 → P186
        └─ P187 iOS readiness, rebuilt without its attribution trailer (tree-identical to 79c447d)
            ├─ merge P164  (auth + exact money, P151, P153/P161 Price Check, P157/P162 exports)
            ├─ merge P163  (P142 deploy gate + P160 secret guard)
            ├─ merge P165  (verification fixes for the P164 seams)
            └─ P188 (build profiles, release/** CI trigger, documentation; 107 migrations)
                └─ P189 (restore-safe account deletion; 111 migrations)
                    └─ P190 (CI hardening, publication policy)  = release/p190-cross-platform-development-rc
```

`audit/p156-account-deletion-security-recovery` is superseded by P189 and stays out of the line.
Design-only and documentation-only branches stay where they are. Old remote branches that carry
historical attribution are outside the P190 ancestry and are not rewritten.

## 3. Push rule

Standing rule (`GIT_WORKFLOW.md` §13): completed development phases SHOULD be pushed to their
feature/release branch after local checks, GitHub Actions runs after the push, and a development
branch need not be feature-complete or Production-ready. Main merge and Production deployment have
separate, stricter gates.

Public visibility does **not** authorize committing credentials, private keys, Production
configuration secrets, personal data, signing material or private backups. Before every push: secret
scan of the diff and history, and no real local usernames, Production account ids, test-user
credentials, registry records or backup content in committed documentation.

## 4. Publishing a release candidate

1. Push **only** the `release/**` branch (no `main`, no force, no old P17x/P18x branches).
2. `.github/workflows/ci.yml` triggers on pushes to `release/**` as well as pull requests, so the push
   starts `build-and-test`, `db-tests` and `native-checks`. Since P193 no workflow triggered by a push can
   deploy: Production is a separate manual release (`docs/release/P193_MAIN_AND_PRODUCTION_POLICY.md`).
3. Watch that run. If a job fails, classify it (product, test, workflow, CI environment, transient,
   capacity) before changing anything; never weaken a required gate to get green.
4. Open a **draft** PR into `main`. Merge only after the owner decisions in
   `docs/release/P188_RELEASE_CANDIDATE.md` §6 and `docs/release/P189_ACCOUNT_DELETION.md`; squash per
   `GIT_WORKFLOW.md`.

## 5. GitHub and Cloudflare settings (APPLIED in P193, 2026-10-03, read back)

1. Branch protection on `main`: pull request required (0 approvals), checks `build-and-test`,
   `db-tests`, `native-checks`, force pushes and deletion blocked. Admins are deliberately not enforced
   (sole maintainer; recovery path).
2. The stale `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` **variables** are deleted. The key
   implicated by the secret-shaped value is **not** known to be revoked: owner action in
   `docs/release/PRODUCTION_RELEASE_CHECKLIST.md`. The four deploy secrets are still to be created
   (`PRODUCTION_SUPABASE_*` are absent, which keeps a real deploy failing closed).
3. Cloudflare Pages: automatic production deployments disabled. Preview-branch settings were left as they were.

## 6. What must pass before a `main` merge

CI green on all three required jobs for the exact head SHA, a reviewed diff, no secrets. Since P193 a
merge is **not** a release, so the hosted migration order, Edge Function deploys and the P189 blockers
(erasure-registry storage, provider retention settings) gate the *Production release*
(`docs/release/PRODUCTION_RELEASE_CHECKLIST.md`), not the merge.
