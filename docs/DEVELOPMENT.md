# Development Environment

Set up a checkout, run the web app and choose the right test suite. Examples include Windows with PowerShell. The [native development guide](../apps/mobile-spike/README.md) covers Expo and device builds. For a deployment, use the [release checklist](release/PRODUCTION_RELEASE_CHECKLIST.md).

---

## 1. Toolchain

| Tool | Version | Install |
|---|---|---|
| Node.js | 24.19.0 (Active LTS) | `winget install OpenJS.NodeJS.LTS` — installed 2026-08-16 |
| pnpm | 10.15.0, pinned via `packageManager` | See note below |
| TypeScript | 6.0.3 (pinned, not the newer 7.x line) | See note below |
| Git | 2.51.1+ | Present |
| GitHub CLI | latest | `winget install GitHub.cli` — installed 2026-08-16 |
| VS Code | latest | Present |
| Supabase CLI | latest | `pnpm add -D supabase` (project-local, version-pinned in the lockfile) |
| Docker Desktop | optional | Only needed for a local Supabase stack — see §4 |

Node 24 is Active LTS as of August 2026. Note that from October 2026 Node moves to one major
release per year with calendar-aligned numbering; revisit the pin then.

The version is pinned in three places that must agree: `.nvmrc`, `package.json` `engines`, and
`packageManager`. CI reads `.nvmrc`.

**pnpm** over npm for a strict, non-flat `node_modules` — a package cannot import something it
did not declare, which prevents a class of bug that only appears in CI. The lockfile is
committed and CI installs with `--frozen-lockfile`.

**pnpm activation note (this machine).** `corepack enable` fails with `EPERM` here because the
global Node install under `C:\Program Files\nodejs` is not user-writable without elevation. The
working alternative, used for this environment, is `npm install -g pnpm@10.15.0` (npm's global
prefix is the user-writable `%APPDATA%\npm`), with the exact version also pinned in
`package.json`'s `packageManager` field so CI and any machine where Corepack *does* work both
resolve to the same pnpm. CI uses `corepack enable && corepack prepare --activate`, which reads
that same pin.

**TypeScript pin note.** `create-vite` currently scaffolds TypeScript 7.x, but `typescript-eslint`
(the linting stack this project uses) caps its peer range at `<6.1.0` as of 2026-08-17. TypeScript
is pinned to the latest 6.x (`6.0.3`) so linting works; revisit the pin once `typescript-eslint`
publishes 7.x support.

---

## 2. First-time setup

Install the pinned packages from the repository root. For a local backend, start Supabase and
read its connection details.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm db:start
pnpm exec supabase status -o env
```

Copy [.env.example](../.env.example) to `.env.local`. Set the app URL and the publishable key
from the **local** stack, then run `pnpm dev`. The file is ignored by Git. Keep it out of commits.

| Variable | Use |
| --- | --- |
| `VITE_SUPABASE_URL` | Client API URL. For local development, use the stack's loopback API URL. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Public client key. Row-level security controls access to each user's records. |
| `VITE_SUPABASE_PROJECT_REF` | Public project identity used where a build needs the project ref. See [.env.example](../.env.example). |
| `SUPABASE_PROJECT_REF` | CLI target for migrations. Only set it for the intended operator workflow. |

### Database test variables

`pnpm test:db` reads `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`
from the shell. `DB_URL` enables the direct Postgres checks. Export the local values from
`pnpm exec supabase status -o env` for that test run. The `db-tests` CI job does this for the
temporary stack it starts. The [local-target guard](TESTING.md#91-destructive-suites-only-run-against-a-local-stack-p203)
rejects hosted test targets.

Keep the service-role value in the test process environment. Browser variables use the `VITE_`
prefix and must contain only public configuration. Hosted Edge Functions receive their
server-side keys from the platform as `SUPABASE_SECRET_KEYS`. The service-key helper supports
the legacy `SUPABASE_SERVICE_ROLE_KEY` for local development.

---

## 3. Commands

Defined in `package.json`. Stable names, so documentation and CI do not drift.

Live since M1/M2:

| Command | Does |
|---|---|
| `pnpm dev` | Vite dev server |
| `pnpm build` | Production build (`tsc -b && vite build`) |
| `pnpm preview` | Serve the production build locally |
| `pnpm typecheck` | `tsc -b --noEmit` |
| `pnpm lint` | ESLint |
| `pnpm lint:fix` | ESLint, auto-fix |
| `pnpm format` | Prettier, write |
| `pnpm format:check` | Prettier, check only (CI uses this) |
| `pnpm test` | Vitest unit, property and configuration tests. Includes `tests/financial/`. |
| `pnpm test:watch` | Vitest in watch mode |
| `pnpm test:e2e` | Playwright (`tests/e2e/`); builds and serves production first |
| `pnpm check` | typecheck + lint + format:check + test — the pre-commit gate |

`pnpm check` must pass before any commit that touches source. It intentionally excludes
`test:e2e` — full browser E2E is a milestone-completion gate (TESTING.md §10), not a fast local
loop. It also excludes `test:db` — the database and authorization suites, added in M3, need a
live Postgres and are a separate, infrastructure-dependent gate.

Live since M3 (database):

| Command | Does |
|---|---|
| `pnpm test:db` | Database and authorization tests (needs `pnpm db:start` first, or CI's ephemeral stack) |
| `pnpm db:start` | Local Supabase stack (needs Docker — see §4) |
| `pnpm db:stop` | Stop the local Supabase stack |
| `pnpm db:migrate` | Apply pending migrations to an already-running local database |
| `pnpm db:reset` | Reset local database to current migrations and re-seed from `supabase/seed/` |
| `pnpm db:seed` | Currently an alias for `db:reset` — the CLI has no standalone "just seed" command distinct from a full reset; see §4 |
| `pnpm db:backup` | Full private backup of the **linked remote** project (roles, schema, data, migration history, SHA-256 manifest) outside git — run before applying anything there. §4 "Backups" |
| `pnpm db:backup --verify <dir>` | Re-verify an existing backup directory (sizes, hashes, content checks) |
| `pnpm db:backup:regression` | Proves the backup captures real rows: disposable Docker database, synthetic ledger, real CLI, fail-closed checks |
| `pnpm db:types` | Regenerate `src/data/database.types.ts` from the local schema |

Live since M4 (auth), all through `pnpm exec supabase …` rather than a package script, because
each is a deliberate act against a remote project rather than part of a loop:

| Command | Does |
|---|---|
| `pnpm exec supabase login` | Authenticate the CLI. Needs a browser; stores a token outside the repo. |
| `pnpm exec supabase link --project-ref <ref>` | Bind this working copy to a remote project |
| `pnpm exec supabase db push` | Apply pending migrations to the linked remote |
| `pnpm exec supabase config push` | Push `config.toml` — **including the invite-only auth hook** — to the linked remote |
| `pnpm exec supabase functions deploy redeem-invitation` | Deploy the redemption function |
| `node scripts/remote-security-check.mjs` | Verify a **deployed** project's security posture. Needs `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`; add `INVITE_TOKEN` for the full redemption phase. Run it after any deploy touching auth, invitations, policies or grants. |

Live since M4.1:

| Command | Does |
|---|---|
| `psql "$DB_URL" -v ON_ERROR_STOP=1 -f scripts/grant-audit.sql` | Assert that `anon` and `authenticated` hold exactly the intended privileges. CI runs it against the ephemeral stack; against a deployed project, paste the file into the Supabase SQL editor instead — it reads catalog metadata only, no rows and no secrets. Clean means no output. |

That audit and `remote-security-check.mjs` answer different questions and neither replaces the
other: one reads what the catalog grants, the other tries to exploit it holding nothing but a
publishable key. SECURITY.md §5.9.

Live since M5 (catalog):

| Command | Does |
|---|---|
| `pnpm exec supabase functions deploy sync-catalog --use-api` | Deploy the ingest function. `--use-api` avoids needing Docker locally (this machine has none — §4). |
| `pnpm exec supabase secrets set CATALOG_SYNC_SECRET=<random>` | Set the ingest function's bearer secret (D-035) — an operator credential, not the service-role key |
| `CATALOG_SYNC_URL=https://<ref>.supabase.co/functions/v1/sync-catalog CATALOG_SYNC_SECRET=<secret> node scripts/run-catalog-sync.mjs --language=en --language=ja` | Full catalog sync, one Edge Function call per set, idempotent, resumable by re-running |
| `... node scripts/run-catalog-sync.mjs --only=<tcgdexSetId>` | Sync one set, for smoke-testing a change |

Neither env var above belongs in `.env.local` — they are shell exports for a one-off operator
command, same posture as `pnpm test:db`'s `SUPABASE_SERVICE_ROLE_KEY` (§2), and `CATALOG_SYNC_SECRET`
is not that key or any Supabase platform secret (SECURITY.md §6).

`supabase db query --linked -f <file.sql>` runs arbitrary SQL against the linked remote project
through the CLI's own authenticated session — no `psql`, no database password needed. Used for
`grant-audit.sql` against the deployed project without pasting into the dashboard SQL editor, and
for one-off inspection during development. Same trust level as the SQL editor (DEVELOPMENT.md §7):
privileged, deliberate, never for routine schema changes (those stay in `supabase/migrations/`).

Live since M7 (Portfolio performance):

| Command | Does |
|---|---|
| `SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... SUPABASE_ANON_KEY=... node scripts/portfolio-perf-benchmark.mjs [--lots=10000] [--keep]` | Seeds one throwaway synthetic account with N lots and times `list_portfolio`/`portfolio_counts`. Deletes the account (cascading every row it created) on exit unless `--keep` is passed. **Never run this against the owner's real account** — an isolated `.invalid` synthetic account only (M7 prompt §101), against either the local stack or a throwaway/dev project. |

`config push` is not optional housekeeping. Gate 1 of the invite-only enforcement lives in
`config.toml`, so a remote project that has had migrations pushed but not config is running with
one of its two gates missing. Gate 2, the `auth.users` trigger, travels with the migrations and
would still hold — but "one gate is enough" is not the posture this project takes.

Live since M9 (pricing and snapshots):

| Command | Does |
|---|---|
| `pnpm exec supabase functions deploy ingest-prices --use-api` / `... deploy ingest-fx --use-api` / `... deploy search-prices --use-api` | Deploy the three M9 Edge Functions |
| `pnpm exec supabase secrets set PRICE_SYNC_SECRET=<random>` | Set `ingest-prices`/`ingest-fx`'s bearer secret (same shape as `CATALOG_SYNC_SECRET`, SECURITY.md §6) |
| `pnpm exec supabase db query --linked -f <one-off.sql>` with `select vault.create_secret('<same random value>', 'price_sync_secret', 'ingest-prices/ingest-fx bearer secret, M9');` | Stores the **same** secret in Supabase Vault so `pg_cron`/`pg_net` can read it at call time — a one-time act against the real project, never in a committed migration file, never displayed. Both copies (Vault + Edge Function secret) must match. |
| `select * from cron.job;` / `select * from cron.job_run_details order by start_time desc limit 20;` (via `supabase db query --linked -f`) | Inspect scheduled jobs and recent run history against a real project (prompt §65) — no credentials in the output |

Cron scheduling itself (`cron.schedule(...)`) lives in the migration
(`20260826120050_m9_cron_schedule.sql`) and needs no separate deploy step — it applies with `db
push` like any other schema change. Only the Vault secret is set out-of-band.

---

## 4. Database workflow

Three ways to run a database, each serving a different purpose — this is a hybrid, not a
either/or choice.

**CI (authoritative for the M3+ gate).** `.github/workflows/ci.yml`'s `db-tests` job runs the
full local Supabase stack in Docker on GitHub's `ubuntu-24.04` runner — which has Docker
preinstalled — on every push and PR. It applies every migration to an empty database, resets and
reapplies to prove reproducibility, runs the database and authorization suites, and generates
TypeScript types. This never touches any remote project or credential, so it is safe to run on
every commit and is what actually proves the M3 gate ("migrations apply to an empty and a seeded
database; the isolation suite passes"), independent of this machine's local setup.

**Local (optional, needs Docker).** `pnpm db:start` runs the same stack locally. Fast, offline,
destructible, and the most convenient way to iterate on a migration before pushing. Requires
Docker Desktop, which is installed on the development machine. `pnpm db:backup` also needs it:
the CLI runs `pg_dump` in a container even against the linked remote. Any database with every
migration applied — local stack, CI stack, disposable container — runs the M9 cron jobs that POST
to the hosted edge functions every 15 minutes (P130-12); deactivate those two jobs locally
(`cron.alter_job(jobid, active := false)`) on any stack that stays up.

### Task-owned local stacks (mandatory for automated sessions, P210)

Several sessions share one Docker Desktop VM (20 GB cap on the development machine). One Supabase
stack is 11 containers and about 2-3 GB; four forgotten stacks plus a browser are enough to starve
the host. Every automated session therefore follows the same lifecycle, implemented by
`scripts/test-lifecycle/` and exercised by `pnpm lifecycle:selftest`:

1. **Start the minimum.** A suite that needs no database (unit, placeholder-backend Playwright,
   UI work) starts no stack. A suite that needs one starts exactly **one**, from a unique name:
   `pnpm lifecycle up --name p210` (project id `pokeportfolio-p210`; a free port block is found
   by checking Docker's published ports as well as the host's, or pass `--base-port`; its own working
   directory created for each start; an explicit `--workdir` must name a new directory; migrations applied; recurring cron jobs deactivated so the stack never calls
   Production; its own erasure-registry sink port, because the sink's chain file is named by port in
   the temp directory and is keyed to the stack that wrote it — a shared port such as 8787 meets
   another session's chain and refuses every deletion). A stack keeps its volumes when it stops, and
   with them the receipts of any deletion a test made, which only agree with the chain written under
   the same key and port; a restart of the same name therefore reuses its port block, sink port,
   token and key, and the chain file is kept with the volume. A chain file that exists without those
   credentials is another run's: `up` refuses and names it, and removing it is the owner's call.
   `pnpm lifecycle env --name p210` prints the connection variables
   (`--format ps1` for PowerShell). Run `pnpm lifecycle inventory` first and prefer reusing the
   stack you already own to starting a second one.
2. **Record the before count.** `inventory` and `up` print the running-container count; copy it
   into the session report. `down` prints the after count.
3. **Prefer `run` for anything that can crash.** `pnpm lifecycle run --name p210 -- pnpm exec
   playwright test --project desktop-chromium-authenticated` starts the stack if needed, runs the
   command with the connection variables, and stops the stack and the command's process tree on
   normal exit, on SIGINT/SIGTERM/SIGHUP (SIGBREAK on Windows) and on an uncaught error
   (`--keep-stack` opts out). A hard kill (`taskkill /F`, `SIGKILL`, a usage-limit termination)
   cannot be caught; that is what `recover` is for.
4. **Stop your own stack at the end.** `pnpm lifecycle down --name p210`. It runs
   `supabase stop --workdir <that stack>` — volumes and local data are preserved, never
   `--no-backup` — and then verifies that nothing of the project remains, that the project volumes
   are still there and that no unrelated container changed state.
5. **After a crash or an abrupt end:** `pnpm lifecycle recover` is a dry run that lists what it
   would stop. Stacks started by `run` whose owning process is gone are stopped by
   `pnpm lifecycle recover --execute`; a stack started by `up` has no owning process and is stopped
   only by naming it (`pnpm lifecycle recover --name p210 --execute` or `down --name p210`).
   Anything without positive ownership evidence is reported as "not mine, left alone".

**What counts as ownership evidence.** A ledger entry written by the tool (kept outside every git
checkout in `~/.pokeportfolio-test-lifecycle/`, override with `PP_LIFECYCLE_HOME`); every live
container carrying that project id having the recorded working directory and being recorded at
start or created after it; the project id not being protected (`pokeportfolio`, the default stack,
and `pokeportfolio-p196c` are, plus anything in `PP_LIFECYCLE_PROTECTED`); for a child process, pid
**and** start time **and** command line all matching what was recorded. One failing container makes
the whole stack ambiguous and nothing is stopped, because the Supabase CLI removes every container
that carries the project label.

**Never, without the owner's explicit authorization in the current prompt:** stop the p196c stack
or any stack that is not in your own ledger; `docker system prune` / `docker volume prune` /
`docker rm` by pattern; `supabase stop --all`; kill processes by executable name (`taskkill /IM
node.exe`, `Stop-Process -Name`, `pkill`); `wsl --shutdown`; quit Docker Desktop. These are shared
services; the tool contains none of them and `tests/ops/test-lifecycle.test.ts` fails if one is added.
A session that needs more memory asks the owner. It does not clean up other people's workloads.

### Docker shutdown policy

This section applies **only when the owner has asked for Docker to be shut down** in the current prompt; no session quits Docker Desktop or runs `wsl --shutdown` on its own initiative (see the previous subsection).

The owner's preference stands: Docker Desktop should not stay running for days unnecessarily when
nothing needs it. But **safe shutdown takes precedence over destructive force termination.** A
real incident (P181) showed why: a prior session's forced kill left a stale
`sailor-ingest.sock`/`.sock.stale` pair that Docker's own graceful `--quit` could not clear on its
next launch, blocking Docker Desktop entirely until the owner intervened manually — a
multi-session-costing failure mode a repeated force-kill can trigger again. The procedure:

1. Stop this session's own stacks (`pnpm lifecycle down --name <name>`) and confirm none remain
   (`pnpm lifecycle inventory`). Stacks that are not in your own ledger are not yours to stop; if they
   are all that keeps Docker running, report that instead of quitting Docker.
2. Attempt a graceful Docker Desktop quit (`Docker Desktop.exe --quit`) and verify it actually
   exited.
3. **Do not repeatedly force-kill Docker/WSL after a failed graceful quit if doing so risks stale
   Docker socket state.** One force-kill attempt after a failed graceful quit is the established
   pattern (P167 onward); if a session observes signs of a prior forced-shutdown artifact (a
   `.sock.stale` file, Docker Desktop failing to relaunch cleanly, `wsl --shutdown` not releasing a
   lock `icacls`/`tasklist` shows nothing holding), **stop** — do not retry the force-kill loop.
   Prefer leaving Docker idle (zero containers, process still running) over corrupting its local
   runtime state; record the state and let the owner restart it. This is a considered exception,
   not a default: most sessions with a clean environment should still force-stop the leftover
   Docker processes once after a failed graceful quit, same as always — only escalate to "leave it
   running" when there is a concrete signal of stale-socket risk, not merely because quitting is
   inconvenient.

**Remote dev project (for manual/interactive work, once linked).** A second free Supabase
project, separate from any project holding real data — see the Supabase environment note in
HANDOVER.md for whether one is linked yet. Useful for `pnpm dev` against real persisted data and
for the owner to poke around in Studio. Not what CI depends on. A bad migration here affects a
shared resource, so `pnpm db:backup` first, always, and never treat Dashboard-applied SQL as
canonical — capture it into a migration immediately or it does not count as done (§ migration
rules below).

### Migration rules

- Every schema change is a timestamped SQL file in `supabase/migrations/`. No exceptions.
- Never edit a migration that has been applied anywhere. Write a new one.
- Never change the schema through the Supabase dashboard. The repository is the source of truth.
- `pnpm db:backup` before applying anything, on any environment holding real data — and stop
  unless it reports `BACKUP COMPLETE`.
- Every migration must apply cleanly to both an empty database and a seeded one — asserted by test.
- Regenerate types (`pnpm db:types`) in the same commit as the migration, so the schema and its
  TypeScript view never disagree.

### Backups

Supabase's free plan provides **no automated backups**. The discipline that replaces them:

1. `pnpm db:backup` before every migration or data repair and after significant data entry.
2. Backups stay private and outside every git checkout, and are copied off-machine.
3. In-app JSON export (V1) as the user-facing escape hatch.

Nothing in the product may imply that backups happen automatically.

**What `pnpm db:backup` does** (`scripts/db-backup/`, P131). `supabase db dump` with no flags is
schema-only — the former `db:dump` script produced zero data rows (P130-06) and was removed.
The replacement runs the repository's pinned Supabase CLI five times against the linked project
(authenticated through the CLI's own login role; no database password on the command line):

| File | Dump |
|---|---|
| `roles.sql` | `--role-only` |
| `schema.sql` | default (application schema) |
| `data.sql` | `--data-only --use-copy`, excluding `storage.buckets_vectors` / `storage.vector_indexes` data |
| `migration_history_schema.sql` | `--schema supabase_migrations` |
| `migration_history_data.sql` | `--data-only --use-copy --schema supabase_migrations` |

Files are written to `<root>/<UTC stamp>.incomplete/`. The backup **fails closed** — non-zero exit,
nothing marked complete, directory renamed `<stamp>.FAILED` — on a CLI error, a missing or
zero-byte file, a `data.sql` without COPY blocks (a schema-only dump), a required table
(`auth.users`, `public.purchases`, `public.acquisition_lots`, …) absent from the data or schema
dump, a truncated COPY block, an empty migration history, an unestablished project identity, or
an output root inside any git work tree. Only after every check passes does it write
`manifest.json` (UTC times, project fingerprint, CLI version, per-file bytes and SHA-256, row
counts for required tables, migration-history rows — no credentials), `README.txt` and a
`BACKUP_COMPLETE` marker holding the manifest's SHA-256, rename the directory to `<stamp>/`, and
re-verify it from disk.

Location: `--out-root <dir>`, else `PP_BACKUP_ROOT`, else
`<parent of the main checkout>/pokeportfolio-private-backups/supabase/`. The owner's hosted
backups so far live in `Pokemonapp-private-backups/supabase/` next to the checkout (P127, P131);
pass that as `--out-root` to keep them together. Add `--expect-migrations <n>` when the hosted
migration count is known (e.g. from `supabase migration list --linked`). The data dumps are each a
single consistent snapshot, but the five dumps are not one transaction: do not run migrations or
bulk writes while a backup is in progress (scheduled price/FX ingestion writing a few rows is
tolerable; the migration history and ledger are what matter).

`pnpm db:backup:regression` is the proof that this captures data: it starts a disposable
`supabase/postgres` container (every `*.supabase.co` host hardcoded in the pre-P137 migration
pinned to 127.0.0.1 as defence in depth, and the two ingest cron jobs asserted inactive), applies
all migrations, seeds a synthetic ledger through `create_purchase`, runs the real backup, and
asserts that `data.sql`'s COPY row counts for `public.acquisition_lots`, `public.purchases` and
`auth.users` equal the database's own counts. Run it after changing anything under
`scripts/db-backup/`.

**Cron dispatch is environment-scoped (P137, closing P130-12).** The two ingest cron jobs no
longer hardcode Production's edge-function hostname; they call a generic
`public.dispatch_ingest_call()` wrapper that reads the target base URL from
`public.environment_ingest_config`, a table no migration ever populates. A fresh local/CI/restored
database therefore has outbound ingest dispatch disabled by construction — no manual
`cron.alter_job(active := false)` workaround needed. Enabling real dispatch is a one-time,
out-of-band `INSERT` against the real Production project only, mirroring how `price_sync_secret`
is already provisioned. See the migration
`supabase/migrations/20260916120000_p137_environment_scoped_ingest_dispatch.sql` for the full
rationale and rejected alternatives, and `scripts/p137/cron-isolation-repro.ts` for the pre/post-fix
proof (fresh, `--network none` disposable databases; no request ever reaches Production).

**Restore**: see **[docs/RESTORE_RUNBOOK.md](RESTORE_RUNBOOK.md)** (P137). Replaying these files
with a plain `psql` and stopping there still yields an insecure, incomplete database — that is
what the runbook's ordered procedure and validation gates exist to prevent. The runbook is
validated for disposable recovery (local/CI/drill targets); full Production disaster recovery
additionally depends on Supabase platform steps (a new project's Auth/Storage bootstrap, the
Before User Created hook wiring, Vault, edge function deploys) that no local tooling can exercise —
see the runbook's §8 for exactly what remains.

---

## 5. Project layout

As it actually exists after M1/M2/M3 — only directories with real content today. `src/features/`
and `src/lib/` are not created yet; they arrive when a later milestone gives them something to
hold, per the "no placeholder directories" rule in CLAUDE.md.

```
.
├─ docs/                     canonical documentation
├─ supabase/
│  ├─ config.toml            local stack config — the invite-only auth hook, password policy,
│  │                         Postgres 17. Pushed to a remote with `supabase config push`.
│  ├─ migrations/            timestamped SQL, one reviewable concern per file (§ below)
│  ├─ functions/             Deno Edge Functions — redeem-invitation, sync-catalog (M5),
│  │                         plus _shared/tcgdex.ts, the TCGdex provider adapter
│  └─ seed/                  synthetic catalog fixtures loaded by `db:reset`
├─ scripts/
│  └─ run-catalog-sync.mjs   drives sync-catalog set-by-set for a full catalog refresh (M5)
├─ src/
│  ├─ domain/                pure TS: Money, allocation, FX, cost-basis, market-value,
│  │                         inventory, spending, sales, position — every FINANCIAL_MODEL formula
│  ├─ data/                  Supabase client (src/data/supabase-client.ts), the bigint/money
│  │                         serialization boundary (src/data/money.ts), catalog.ts (search/detail
│  │                         queries, M5); database.types.ts is generated by `pnpm db:types`, not
│  │                         hand-written
│  ├─ auth/                  session context, the useAuth hook, and the route guards
│  ├─ features/              vertical slices — auth screens, admin invitations, home, catalog (M5)
│  ├─ ui/                    design-system components (owned, not a dependency)
│  ├─ router.tsx             TanStack Router route tree (code-based, not file-based, for now)
│  ├─ main.tsx                entry point
│  └─ styles/                Tailwind v4 entry
├─ tests/
│  ├─ financial/             mandatory gate — worked examples E1/E3/E7, invariants, allocator properties
│  ├─ data/                  pure unit tests for the src/data/ boundary (no database)
│  ├─ db/                    constraint/trigger tests and the money-boundary proof — needs a database
│  ├─ authorization/         two-client RLS attack suite, table-driven — needs a database
│  └─ e2e/                   Playwright — app-shell smoke plus the auth screens
├─ vitest.db.config.ts       separate Vitest project for tests/db + tests/authorization (`pnpm test:db`)
└─ .github/workflows/ci.yml  build-and-test (install → typecheck → lint → format:check → test →
                              build → secret scan) plus db-tests (ephemeral Supabase stack → migrate
                              → authorization suite → generate types)
```

`src/lib/` still does not exist, deliberately — it arrives when a later milestone gives it real
content, per the "no placeholder directories" rule in CLAUDE.md.

**Boundary rule:** `src/domain/` imports nothing from React, Supabase or any UI library. If a
formula needs data, it takes it as an argument. This is what keeps the financial suite free of
mocks. Verified today: every `src/domain/*.ts` file's only imports are other `src/domain/*.ts`
files.

---

## 6. Conventions

- TypeScript `strict`, plus `noUncheckedIndexedAccess` and `noImplicitOverride`. No `any` in
  committed code.
- Zod (or an equivalent parser) validates every external payload — provider responses and form
  input alike — once M3+ introduces external payloads. Not adopted yet; nothing external exists
  for it to validate in M1/M2.
- Money never crosses a boundary as a bare number. A `Money { minorUnits: bigint, currency:
  CurrencyCode }` type (`src/domain/money.ts`) makes unit mistakes a compile error. Values are
  created only through the factory functions in that module — never through a struct literal or a
  JS float.
- Prettier for formatting; no debate.
- Claude Code project defaults: the one tracked file under `.claude/` is `.claude/settings.json`
  (default model `claude-sonnet-5-5`, `effortLevel` `high`). A fresh worktree therefore starts on
  Sonnet 5.5 at High without flags. Per-session `--model`/`--effort` and the git-ignored
  `.claude/settings.local.json` override it. Everything else under `.claude/` stays ignored; keep
  secrets, permissions and session state out of the shared file.
- Conventional commit prefixes (`feat:`, `fix:`, `docs:`, `chore:`, `test:`, `refactor:`).
- Comments explain intent and constraints. Code that needs a comment to explain *what* it does
  gets rewritten instead.

---

## 7. Bootstrapping the first administrator

Once per environment, and it takes privileged database access on purpose. There is no
"first user to register becomes admin" path, and no email address is hardcoded anywhere in this
repository.

The bootstrap runs through the same two gates as every other account — it does not bypass them, it
uses the privileged half of the same flow the redeem-invitation function uses.

**1. Issue a bootstrap invitation.** In the Supabase SQL editor, or `psql` against the project,
both of which already require credentials the owner alone holds:

```sql
with fresh as (
  select lower(btrim('<the owner''s address>')) as email,
         replace(replace(rtrim(encode(extensions.gen_random_bytes(32), 'base64'), '='),
                 '+', '-'), '/', '_') as token
),
ins as (
  insert into public.invitations (token_hash, email, created_by, label, expires_at)
  select public.hash_invitation_token(f.token), f.email,
         null,                                  -- null created_by = issued out of band
         'bootstrap', now() + interval '2 hours'
  from fresh f
  returning id
)
select f.token from fresh f;
```

The token is generated *in the database* and returned once, rather than typed in. That matters for
more than convenience: a token pasted into a statement has been on a clipboard, in a scrollback,
and possibly in a chat window, whereas this one exists in exactly one place — the query result in
front of the person running it. The database stores only the SHA-256 either way.

Keep the expiry short; this one is redeemed within minutes. Data-modifying CTEs run to completion
whether or not the outer query reads them, so the `ins` branch executes even though nothing selects
from it.

**2. Redeem it through the ordinary UI**, at `/invite/<that string>`. A normal, non-admin account
is created, with a normal profile.

**3. Promote it**, again through privileged database access:

```sql
update public.profiles set is_admin = true
where id = (select id from auth.users where email = lower(btrim('<the same address>')));
```

`profiles.is_admin` has no client UPDATE grant at all, so this is the only way it can happen.

From here the owner invites everyone else through the application. The bootstrap is never repeated
in that environment.

**Do not commit the address or the token.** Neither belongs in this repository, in a migration, in
a seed file or in a commit message.

---

## 8. Windows notes

- Line endings: `.gitattributes` enforces LF in the repository, so a Windows checkout does not
  produce diff noise.
- Long paths: `git config --global core.longpaths true` if `node_modules` ever hits the limit.
- Use PowerShell for tooling. Scripts in `package.json` stay POSIX-portable — no
  PowerShell-specific syntax in npm scripts.

---

## 9. Deployment

The development app is served from **Cloudflare Pages, Free plan, no payment method**, at
`https://pokeportfolio-dev.pages.dev`. Git-connected: merging to `main` triggers a build. Nobody
deploys by hand, and nothing is uploaded from a laptop.

| Setting | Value |
|---|---|
| Repository | `Oskarhn/pokeportfolio` (private, via the Cloudflare GitHub App) |
| Production branch | `main` · preview deployments **off** |
| Build command | `pnpm build` · output `dist` |
| Node / pnpm | `.nvmrc` pins Node; `PNPM_VERSION` pins pnpm — Pages does not read `packageManager` |
| Environment | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `PNPM_VERSION` |

**Those are the only three variables, and none of them is a secret.** The publishable key ships in
the bundle by design. The Supabase secret key lives in the Edge Function environment and the
database password in the owner's password manager; neither belongs in a frontend build, and a
frontend build has no use for either.

**The build refuses a wrong public configuration (P160, D-160).** `pnpm build` starts with
`node scripts/check-public-env.mjs`; `vite.config.ts` repeats the check for a direct `vite build`;
`node scripts/check-dist-secrets.mjs` judges the finished `dist/`. On Cloudflare Pages (`CF_PAGES=1`)
the URL must be exactly `https://<ref>.supabase.co` and the key a `sb_publishable_…` key — a
localhost URL, a placeholder or a legacy JWT there fails the build with a category, never a value.
`pnpm check:public-env` runs the input check by hand; `pnpm check:github-config` lists, by **name**
only, whether the four repository secrets the CI Production deploy job needs exist and the two
legacy `VITE_*` Actions variables are gone (P163, D-163). That job reads its two public build values
from repository secrets — not variables — because GitHub prints a step's resolved `env:` block
before the step runs and redacts secrets there but not variables; the values are public in the bundle
either way. See [security/RELEASE_PREFLIGHT_P163.md](security/RELEASE_PREFLIGHT_P163.md).

**Environment variables are baked in at build time.** Editing one in the dashboard changes nothing
until a redeploy. This is not theoretical — the first deployment of this project went out with two
transposed characters in the Supabase project ref, so every request failed and the invite page said
"Could not reach the server". Verify after any change to them:

```bash
curl -s https://pokeportfolio-dev.pages.dev/ | grep -o 'assets/index-[A-Za-z0-9_-]*\.js'
curl -s https://pokeportfolio-dev.pages.dev/assets/<that file> | grep -o 'https://[a-z]*\.supabase\.co'
```

**Three things outside Cloudflare have to agree with the deployed origin**, and all three fail
quietly rather than loudly:

| What | Where | Symptom if wrong |
|---|---|---|
| `ALLOWED_ORIGINS` | `supabase secrets set` | Redemption, `delete-account`, `search-prices` and `fetch-fx-rate` blocked by CORS in the browser (the last two show as a silent `—` for prices / an unavailable FX rate) |
| `site_url` | `config.toml` → `config push` | Recovery links point at the wrong host |
| `connect-src` in the CSP | derived from `VITE_SUPABASE_URL` at build | Every Supabase call blocked |

The third is generated rather than written precisely so it cannot be the one that drifts —
`vite.config.ts` emits `_headers`, and the build fails outright if `VITE_SUPABASE_URL` is unset.

**After any deploy, run the gate in [SECURITY.md](SECURITY.md) §13.** Nine checks, against the
environment that was deployed to. A green CI run is not one of them.

---

## 10. Debugging

- Vite dev server with source maps.
- React DevTools and TanStack Query DevTools in development builds only.
- Supabase logs in the dashboard for Edge Function and Postgres errors.
- Mobile: Safari Web Inspector over USB for a real iPhone. Emulation is a first pass, not proof.
- Never log monetary amounts, collection contents, tokens or full email addresses — this applies
  to development logging too, because that is where such lines get committed by accident.


## Account deletion and restores (P189)

Deleting an account is a server-side workflow (`delete-account` Edge Function) that records the
erasure in an **off-platform registry before it destroys anything**; a restored database must pass the
erasure gate before it serves. Operator procedure: [security/RESTORE_RUNBOOK.md](security/RESTORE_RUNBOOK.md)
(read it before any restore; the key points are repeated here because they are easy to forget):

- **Never promote a restored database before `restore-gate postcheck` and `promote-check` exit 0.** The
  restore drill (`scripts/p137/restore-drill.ts`) fails unless the gate ran (`--erasure-registry <file>`,
  key in `ERASURE_REGISTRY_KEY`).
- **Function secrets** (hosted: `supabase secrets set`, never committed): `ERASURE_REGISTRY_URL`
  (https), `ERASURE_REGISTRY_TOKEN` (append only). Without them every deletion is refused with
  `503 deletion_unavailable`. The registry key is **not** an Edge Function secret; it lives with the
  registry and the operator.
- **Deploy order for the deletion migrations** (never executed against the hosted project in P189):
  verified backup (`pnpm db:backup`, `BACKUP COMPLETE`) → read-only finance diagnostics → `db push
  --dry-run` must list the four P189 migrations (`20261002120000`…`20261002130000`) in order → push →
  deploy the function **before** the client → grant audit → client. Do not push until the owner has
  chosen registry storage; the function would only refuse deletions, but the UI would show them.
- **Local stacks:** the stack's `supabase/config.toml` reads `ERASURE_REGISTRY_*` from the environment
  at `supabase start`; the test suites start the reference sink (`tests/db/global-setup.ts`). After
  `supabase db reset`, deactivate the cron jobs and delete the temp registry file together with it.
