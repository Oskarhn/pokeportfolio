-- Operator diagnostics for shared catalog and market data. Run with psql on a
-- synthetic local stack or an authorized read-only replica. No account data.
\set ON_ERROR_STOP on
begin read only;
set local statement_timeout = '20s';
set local timezone = 'UTC';

-- Potential identity collisions, including inactive rows. Preserve every ID
-- until the underlying printings and all foreign keys have been reconciled.
with identities as (
  select v.card_id, v.id, v.finish, v.subtype, v.size,
    array(select token from unnest(string_to_array(v.stamp, '+')) token
          order by token collate "C") as stamps
  from public.card_variants v
)
select c.language, c.tcgdex_card_id, i.finish, i.subtype, i.size, i.stamps,
  array_agg(i.id order by i.id) as candidate_variant_ids
from identities i join public.cards c on c.id = i.card_id
group by i.card_id, c.language, c.tcgdex_card_id, i.finish, i.subtype, i.size, i.stamps
having count(*) > 1
order by c.language, c.tcgdex_card_id, i.finish, i.subtype, i.size, i.stamps
limit 100;

-- Recent like-for-like comparisons. The 10x ratio and five repeats are
-- triage signals only. Keep amounts numeric and compare within provider,
-- variant, currency and metric to avoid false flags after a fallback change.
with series as (
  select s.*,
    lag(value_minor) over w as previous_minor,
    count(*) over (
      partition by card_variant_id, provider, source_currency, price_kind, value_minor
    ) as occurrences
  from public.price_snapshots s
  where snapshot_date >= current_date - 90
  window w as (
    partition by card_variant_id, provider, source_currency, price_kind order by snapshot_date
  )
), flagged as (
  select card_variant_id, provider, price_kind, source_currency, snapshot_date,
    value_minor, previous_minor, provider_updated_at, retrieved_at,
    value_minor < 0
      or (provider = 'tcgdex_cardmarket' and source_currency <> 'EUR')
      or (provider = 'tcgdex_tcgplayer' and source_currency <> 'USD') as invalid_amount_or_currency,
    snapshot_date > current_date as future_date,
    previous_minor > 0 and value_minor > 0
      and (value_minor::numeric >= previous_minor::numeric * 10
        or previous_minor::numeric >= value_minor::numeric * 10) as large_change,
    occurrences >= 5 as repeated_value
  from series
)
select * from flagged
where invalid_amount_or_currency or future_date or large_change or repeated_value
order by snapshot_date desc, card_variant_id, provider
limit 100;

-- FX provenance for the latest snapshot per variant/provider. Age is relative
-- to the price date, independent of the date on which this report runs.
with latest as (
  select distinct on (card_variant_id, provider)
    card_variant_id, provider, source_currency, snapshot_date
  from public.price_snapshots
  order by card_variant_id, provider, snapshot_date desc
), rate_dates as (
  select wanted.source_currency, wanted.snapshot_date,
    (select rate_date from public.fx_rates f
     where f.base_currency = wanted.source_currency and f.quote_currency = 'NOK'
       and f.source = 'norges_bank' and f.rate_date <= wanted.snapshot_date
     order by f.rate_date desc limit 1) as rate_date
  from (select distinct source_currency, snapshot_date from latest) wanted
)
select l.provider, l.source_currency, l.snapshot_date, r.rate_date,
  l.snapshot_date - r.rate_date as fx_age_days,
  current_date - l.snapshot_date as observation_age_days,
  count(*) as variant_count
from latest l join rate_dates r using (source_currency, snapshot_date)
group by l.provider, l.source_currency, l.snapshot_date, r.rate_date
order by fx_age_days desc nulls first, observation_age_days desc, l.provider
limit 100;

-- Signals about execution and provider failures. Current main lacks P201's
-- per-variant attempt table, so these rows cannot establish queue fairness.
select kind, status, started_at, finished_at, batch_size, cards_fetched,
  snapshots_written, ambiguous_mapping_count, provider_error_count
from public.price_sync_runs
order by started_at desc, id desc limit 50;

select language, tcgdex_set_id, status, cards_seen, cards_upserted, variants_upserted,
  started_at, finished_at, error is not null as has_error
from public.catalog_sync_runs
order by started_at desc, id desc limit 50;
rollback;
