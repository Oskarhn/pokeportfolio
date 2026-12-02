# Market integrity operator notes

## TCGdex contract evidence

On 2026-12-01, six bounded public card requests and two detail projections used
the [TCGdex public REST API](https://tcgdex.dev/).

- [English base1-4](https://api.tcgdex.net/v2/en/cards/base1-4) uses holo with
  subtypes including `unlimited` and `shadowless`. First Edition was expressed
  as stamp `1st-edition` with subtype `shadowless`. Card-level TCGplayer supplied
  a single `holofoil` bucket. Two separate embedded Cardmarket entries returned
  the same trend for stamped and unstamped Shadowless. This merits review.
- [English base1-58](https://api.tcgdex.net/v2/en/cards/base1-58) included stamped
  and unstamped Red Cheek and `poketour-99` with `unlimited`. Only one
  card-level TCGplayer `normal` bucket appeared across eight variants.
- [French base1-4](https://api.tcgdex.net/v2/fr/cards/base1-4) had localized
  `1re Édition` and `illimité`. It shared the English TCGplayer product ID.
- [English sve-001](https://api.tcgdex.net/v2/en/cards/sve-001) had two
  indistinguishable unstamped standard reverse entries with no subtype and
  different embedded prices, including explicit zero. It had separate stamped
  Player Rewards and Professor Program entries. Card-level TCGplayer was null.
- [Japanese sv1a-001](https://api.tcgdex.net/v2/ja/cards/sv1a-001) had Cardmarket
  in EUR, a zero holo trend alongside null values and null TCGplayer.
- English `swsh1-001` returned 404.

Successful samples used EUR and USD fractional major units and UTC provider
update timestamps. Those timestamps describe the provider's publication.
Explicit edition-specific TCGplayer bucket names and reordered multi-stamp
payloads remain unconfirmed. The SVE fixture is a minimal projection. Tests
for reordered stamps and multiple differently named finish buckets are synthetic.

## Identity

A provider card maps by language and provider ID. Its variants map by internal
card ID, finish, stamp, subtype and size. Holdings and price snapshots reference
variant UUIDs. Search reports active variant counts. Product IDs can be shared
across printings or languages. Sorted exact stamp tokens identify candidates for
review. The adapter withholds prices for collisions occurring in one payload.
Existing UUIDs and stored stamp strings retain their representation. An isolated
reorder can still go unmatched until a verified alias exists.

For reconciliation, verify the underlying printing in each collision. Distinct
printings need an additional discriminator. Proven equivalent printings need an
audited alias or UUID mapping, counts of referencing holdings and histories,
and explicit same-provider/date snapshot conflict handling. Preserve superseded
observations outside the active series. Rehearse foreign-key updates, valuation
totals and rollback before approving a migration.

## Diagnostics and FX

Run [the SQL report](../../scripts/p214-market-integrity.sql) with psql on a
synthetic local database or an authorized read-only replica. It reads shared data
with a statement timeout and capped output. Relative jumps and repeated values
are review signals. Illiquid cards may repeat prices, and legitimate cards can
be expensive. The existing daily unique key prevents persisted duplicates.
Historical misassignment or overwritten observations generally require
retained provider payloads to diagnose. Check the underlying printing and
source before making corrections.

Inspect lag using snapshot and run timestamps. Check provider error and
ambiguity counts before blaming queue order. Per-variant fairness requires
P201's attempt records. Keep catalog sync operator-driven while provider
listing completeness and per-set job ordering lack guarantees.

The report exposes which Norges Bank rate date would be used, including gaps
and age in calendar days relative to the observation. Friday fallback may be
appropriate for a weekend. Holidays and long outages can produce greater age.

- **A. Maximum FX age.** Define an approved business calendar, age limit and
  behavior at the limit.
- **B. Stale FX disclosure.** Retain the conversion and display the selected
  rate date and age.
- **C. Missing conversion.** Retain the original currency quote and leave NOK
  missing when the selected rate exceeds an approved age.

Backdated purchases post with explicit transaction FX provenance. Existing
frozen ledger cost stays fixed under all three alternatives. Approve any
market conversion and ledger posting rules separately.

## Catalog synchronization

Each set run fetches a listed card ID once, upserts successful detail and
preserves existing rows on omissions or failed requests. An omitted card
stays searchable until its retirement is explicitly verified. A previously
inactive card can reappear through an ordinary successful upsert. Compare
provider listing counts and detail success counts before scheduling a retry.
Concurrent writes to the same printing still use last-writer-wins metadata.
