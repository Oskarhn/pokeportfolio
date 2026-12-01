# PokePortfolio documentation

Use this index to find the specification, runbook or evidence behind a change. Start with the
[project handover](../HANDOVER.md) when you need the recorded release or integration status.

## Product and design

| Document | What it answers |
| --- | --- |
| [Product specification](PRODUCT_SPEC.md) | What the app does and what falls outside its scope |
| [User flows](UX_FLOWS.md) | What the user sees from first action to completion, cancellation or failure |
| [Financial model](FINANCIAL_MODEL.md) | How cost, value and results are calculated, with worked examples |
| [Design system](DESIGN_SYSTEM.md) | Typography, colour, layout and interaction conventions |
| [Screenshots](SCREENSHOTS.md) | Android test captures with the state and data source identified |
| [Planning freeze](PLANNING_FREEZE.md) | Which decisions are settled and when a decision can be revisited |
| [Roadmap](ROADMAP.md) and [backlog](BACKLOG.md) | Delivery phases and work that remains unscheduled |

## Build and test

| Document | What it answers |
| --- | --- |
| [Development guide](DEVELOPMENT.md) | Local setup, environment variables, commands and migrations |
| [Architecture](ARCHITECTURE.md) | Browser client, Supabase, background jobs and design choices |
| [Data model](DATA_MODEL.md) | Tables, ownership, lifecycle and database invariants |
| [Testing](TESTING.md) | What to run locally and what the release gates require |
| [Git workflow](GIT_WORKFLOW.md) | How branches, pull requests and CI fit into a release |
| [Native mobile](mobile/README.md) | Expo setup, supported flows and Android or iOS evidence |
| [Scanner research](SCANNER_RESEARCH.md) | Recognition experiments, limits and sources |
| [Scanner source notes](M15_SOURCE_PROVENANCE.md) | Which inputs formed the M15 scanner integration |
| [API and data sources](API_SOURCES.md) | Catalogue, artwork, price and FX providers and their limits |

## Operate and release

| Document | What it answers |
| --- | --- |
| [Current-state notes](CURRENT_STATE/README.md) and [state index](PROJECT_STATE.json) | Recorded frontend, database, release and mobile state |
| [Release records](release/README.md) and [launch checklist](LAUNCH_CHECKLIST.md) | Rollout evidence and gates to check before a release |
| [Security and privacy](SECURITY.md) and [security notes](security/README.md) | Access boundaries, deletion and incident procedures |
| [Restore runbook](RESTORE_RUNBOOK.md) | What to verify before promoting restored data |
| [Publication checklist](PUBLICATION_CHECKLIST.md) | The repository publication review |
| [Cost policy](COST_POLICY.md) | The operating target and who can approve exceptions |

## Understand a past decision

Use the [decision log](DECISIONS.md) for the rule that was accepted. The
[project journal](PROJECT_JOURNAL.md) explains how work unfolded. The
[research notes](RESEARCH.md) collect the sources and trade-offs. For older release and milestone
records, use the [handover archive](handover/README.md) or the [changelog](../CHANGELOG.md).
