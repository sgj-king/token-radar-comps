# Comps Radar for Token Radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/sgj-king/token-radar-comps/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/sgj-king/token-radar-comps/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token-launch radar for make.fun's [`token-radar-01` bounty](https://make.fun/bounty/token-radar-01): it reads a sealed
DefiLlama snapshot, ranks every pre-token protocol by an implied value, and hands
in a static dashboard that shows the board, a detail view per protocol and a farm
plan for each one.

## The model (radar-2)

`implied = round( tvl_usd x comps(category) x growth x maturity )`

- `comps(category)` is the median market-cap-to-TVL ratio of the live-token
  protocols in the same category (at least 3 peers), clamped to 0.02x–1.50x.
  A category with too few live peers falls back to the global median over all
  live-token protocols. A DEX and a liquid-staking protocol with the same TVL are
  worth different amounts because the market already pays different multiples for
  their live peers; no protocol name is ever special-cased.
- `growth = 1 + clamp(change_7d, -60, 120) / 100 x 0.5`
- `maturity = 0.6 + min(age_days, 1095) / 1095 x 0.4` (unknown age: 365 days)

The board covers all 40 watchlist protocols plus every other rankable pre-token
protocol below the $50M floor (226 rows on this snapshot). Live-token protocols
are set aside with their market caps shown, never mixed into the ranking. Every
row carries a 7-step farm plan derived from the protocol's own category, chains,
TVL and age, each step with a cost and a time.

## Run it

Node 22 or later, standard library only:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

That writes `out/board.json`, `out/data.js`, `out/dashboard/`,
`out/screenshots/` and `out/dossier.json` (via `vendor/makefun-board.ts`,
the kit's library, byte for byte). The dashboard is a static page with no
network: `dashboard/index.html` reads `data.js` beside it.

## Files

- `main.ts` — reads the snapshot, scores the board, writes the outputs.
- `lib/model.ts` — the radar-2 model, the comps table and the farm plans.
- `vendor/makefun-board.ts` — the kit's dossier library, unchanged.
- `dashboard/` — the static page (search, category filter, sorting, detail view).
- `screenshots/` — the board, a detail view and a filtered view, rendered at 1440x900.

## License

MIT. See `LICENSE`.
