# lattice-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/denox035/lattice-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/denox035/lattice-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

LATTICE is a token launch radar. It reads a sealed snapshot of every protocol DefiLlama tracks, finds the ones that record no token, and ranks 198 of them by an implied value that is calibrated — not asserted: each protocol's multiple is the median market-cap-to-TVL ratio of live protocols in its category and TVL band, shrunk toward the market median where the peer set is small. The model is dynamic: no protocol name is special-cased, so it would rank a new launch the same way it ranks the ones in the snapshot.

The board applies the watchlist's own structural test at every size — not only above the floor: of 342 protocols that record no token, 144 are wrapped, staked or bridged products of tokens that already trade, exchanges, or versioned pools, and they are kept off the board. What remains is 40 watchlist protocols plus 158 the radar found at any size. Every row carries a seven-step farm plan with what it costs and how long it takes, and the dashboard shows the board, a detail view with the full value breakdown for each protocol, live-token comps and the full method.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input /path/to/snapshot.json
```

Node 22 or later, standard library only, no install. The program reads the snapshot, writes the ranked board to `out/board.json`, the dashboard data to `out/data.js`, and copies `dashboard/` and `screenshots/` to `out/`, then writes `out/dossier.json`. Two runs write byte-identical output. The farm plans are derived from each protocol's own record — category, chains, size and age — never from a hand-written list of names.

---

<sub>Entered on [make.fun](https://make.fun/?ref=6qrh79v5&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
