# PokePortfolio

PokePortfolio keeps a Pokémon TCG collection and its spending records together. Track raw cards,
graded cards and sealed products. Record what each purchase cost, which copy you sold and where a
card came from after opening a pack or box.

The web app runs in a desktop browser or as an installed PWA on a phone. The repository also
contains a React Native app built with Expo. Android builds have been tested on an emulator.
For the recorded production version and the status of the native builds, see the
[project handover](HANDOVER.md).

## Screens from the app

<a href="docs/mobile/p178-screenshots/02-collection-unpriced.png"><img src="docs/mobile/p178-screenshots/02-collection-unpriced.png" alt="Android collection with unpriced holdings and an unavailable collection total" width="220"></a>
<a href="docs/mobile/p178-screenshots/06-price-check-confirmed.png"><img src="docs/mobile/p178-screenshots/06-price-check-confirmed.png" alt="Android Price Check with the printing confirmed and provider prices unavailable" width="220"></a>

These Android test captures use synthetic holdings. The [screen gallery](docs/SCREENSHOTS.md)
explains the states shown here and includes search and card detail.

## How the numbers work

Buying an Elite Trainer Box for 799 NOK adds 799 NOK to the spending ledger. Opening the box keeps
that expense in the ledger and records where the resulting cards came from. The app can compare
the value of the contents with the cost of the opening where there is enough data. It does not
invent a purchase price for each pull.

A card with no usable price still belongs in the collection, including ordinary cards and duplicates.
A missing price is shown as unavailable. Actual zero amounts remain zero. Monetary amounts use
integer minor units and an explicit currency. The [financial model](docs/FINANCIAL_MODEL.md)
explains cost basis, rounding, FX, sales and what each figure means.

## Run the web app locally

Use Node.js 24.19.0 or newer, the pnpm version pinned in
[package.json](package.json) and Docker for the local Supabase stack.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm db:start
pnpm exec supabase status -o env
```

Copy [.env.example](.env.example) to `.env.local`. Set `VITE_SUPABASE_URL` and
`VITE_SUPABASE_PUBLISHABLE_KEY` using the local stack's API URL and publishable key. Then run
`pnpm dev`. Stop the local stack with `pnpm db:stop` when you finish.

The [development guide](docs/DEVELOPMENT.md#2-first-time-setup) covers Windows setup and the test
environment. Follow the [administrator setup](docs/DEVELOPMENT.md#7-bootstrapping-the-first-administrator)
to try the invite flow. The [native development guide](apps/mobile-spike/README.md) has separate
instructions for Expo and device builds.

## Find the right document

| I want to… | Start here |
| --- | --- |
| Understand the features and boundaries | [Product specification](docs/PRODUCT_SPEC.md) and [user flows](docs/UX_FLOWS.md) |
| Understand an amount in the app | [Financial model and worked examples](docs/FINANCIAL_MODEL.md) |
| Run the project or change code | [Development](docs/DEVELOPMENT.md), [architecture](docs/ARCHITECTURE.md) and [testing](docs/TESTING.md) |
| See what has shipped | [Handover](HANDOVER.md) and [release records](docs/release/README.md) |
| Find a design, decision or runbook | [Documentation index](docs/README.md) |

## Privacy and sources

The hosted app requires an invitation. PostgreSQL row-level security isolates each user's records.
Application administrators manage invitations. The operator still has infrastructure-level database
access. See the [security model](docs/SECURITY.md) for the full boundary.

PokePortfolio is an unofficial project and is unaffiliated with The Pokémon Company, Nintendo,
Creatures Inc. and GAME FREAK. The app uses its own branding. The repository documents the [catalogue, artwork, pricing and exchange
rate sources](docs/API_SOURCES.md), including TCGdex, Cardmarket, TCGplayer and Norges Bank.
