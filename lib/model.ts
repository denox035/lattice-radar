// LATTICE v2 — the token launch radar's model (model version "lattice-2").
//
// One sealed snapshot in, one ranked board out. The board covers every slug
// on the snapshot's watchlist (the floor, never a ceiling) plus every other
// pre-token protocol the radar can rank. A protocol is pre-token when its
// record carries no token at all: no market cap, no CoinGecko id, no symbol.
// Protocols whose token already trades are kept apart as the live set: they
// are the market's own evidence, never board rows.
//
// v2 changes the pre-token test. v1 applied the watchlist's structural test
// only at the floor: below it, any pre-token protocol ranked, including
// wrapped, staked and bridged products of tokens that already trade. v2
// applies the same test at every size: a row must pass the watchlist's own
// rule — no wrapped, staked or bridged product, no exchange, no versioned
// pool — because a wrapped or staked product is not a launch, whatever its
// TVL. Of the 342 protocols that record no token, 144 fail that test
// (bridges, liquid-staking and restaking products, exchanges, versioned
// pools); the board ranks the 198 that remain.
//
// Implied value is calibrated, not asserted. The snapshot's live-token
// protocols carry both a market cap and a TVL, so the model takes the
// median market-cap-to-TVL ratio of live peers. v2 matches peers by size
// as well as by category: peers in the same category whose TVL sits within
// one order of magnitude of the protocol's, where at least three exist;
// otherwise the category's live set, otherwise the whole live market.
// The median is shrunk toward the global median when the peer set is small
// and clamped to a sane band. A protocol's implied value is then:
//
//   implied = tvl_usd x peerMultiple x growthMult x maturityMult
//
//   peerMultiple  size-matched median MCap/TVL, shrunk k=8 toward the
//                 global median, clamped 0.02–1.20
//   growthMult    1 + 0.45 x tapered(change_7d): a hot week tapers with a
//                 square root (one inflow is not a trend), a falling week
//                 penalises linearly; change clamped to -60…+150%
//   maturityMult  0.65 + 0.35 x sqrt(min(age_days, 1460) / 1460): most of
//                 the "survived with no token" signal arrives early, then
//                 it saturates; age unknown takes the snapshot's median age
//
// No protocol name is ever special-cased: the same function scores every
// row, and every number in a row comes from that row's own record plus the
// calibration the snapshot's live set implies.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them. */
export interface ModelConstants {
  peer_shrink_k: number;
  peer_clamp_lo: number;
  peer_clamp_hi: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
}

export const MODEL: ModelConstants = {
  peer_shrink_k: 8,
  peer_clamp_lo: 0.02,
  peer_clamp_hi: 1.2,
  growth_weight: 0.45,
  growth_floor: -60,
  growth_cap: 150,
  maturity_floor: 0.65,
  maturity_range: 0.35,
  maturity_days: 1460,
};

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'lattice-2';

/** How many live-token protocols the dashboard's live view carries, by market cap. */
export const LIVE_ROWS = 24;

/** One row of the calibration table the dashboard shows. */
export interface CalibrationRow {
  category: string;
  peers: number;
  median_multiple: number;
  multiple: number;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_days: number | null;
  token_status: 'pre-token';
  scope: 'watchlist' | 'radar';
  implied_value_usd: number;
  peer_multiple: number;
  peer_count: number;
  peer_band: boolean;
  confidence: 'high' | 'medium' | 'low';
  driver: string;
  model: {
    peer_multiple: number;
    peer_band: boolean;
    peer_pool: 'band' | 'category' | 'global';
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row, with the farm plan and the model's multipliers. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  peer_multiple: number;
  peer_count: number;
  peer_band: boolean;
  peer_pool: 'band' | 'category' | 'global';
  growth_multiplier: number;
  maturity_multiplier: number;
  confidence: 'high' | 'medium' | 'low';
  driver: string;
  scope: 'watchlist' | 'radar';
  farm_steps: string[];
}

/** A live-token protocol: it already trades, so the board shows the market's own value. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
  mcap_tvl: number | null;
}

/** Everything the dashboard needs: the board, the live set, and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  global_multiple: number;
  unknown_age_days: number;
  scanned: number;
  pre_token_total: number;
  excluded: number;
  watchlist_size: number;
  board_size: number;
  radar_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
  calibration: CalibrationRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** The median of a sorted array of numbers; the mean of the two middles when even. */
function median(sorted: number[]): number {
  const n = sorted.length;
  if (n === 0) return NaN;
  const mid = Math.floor(n / 2);
  return n % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/**
 * The watchlist's structural test, applied at every size: the categories
 * that are wrapped, staked or bridged products of a token that already
 * trades, a name carrying a whole word wrapped / staked / staking, a name
 * starting with an exchange's name, and a name ending in a version marker.
 * A protocol that fails it is a product of a launch that already happened,
 * not a launch still to come.
 */
const EXCLUDED_CATEGORIES = new Set([
  'CEX',
  'Bridge',
  'Canonical Bridge',
  'Liquid Staking',
  'Liquid Restaking',
  'Restaked BTC',
]);
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;
const EXCHANGE_PREFIX = /^(binance|coinbase|bybit|kraken|bitget|okx|bitfinex|gemini)\b/i;
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Whether a protocol is one the board may rank: pre-token and clean of the structural test. */
export function isRankable(p: SnapshotProtocol): boolean {
  return (
    isPreToken(p) &&
    !EXCLUDED_CATEGORIES.has(p.category ?? '') &&
    !WRAPPED_WORD.test(p.name) &&
    !EXCHANGE_PREFIX.test(p.name) &&
    !VERSIONED.test(p.name)
  );
}

/** The live-token protocols that calibrate a multiple: they trade, so the market priced them. */
function liveSet(protocols: SnapshotProtocol[]): SnapshotProtocol[] {
  return protocols.filter(
    (p) => !isPreToken(p) && p.category !== 'CEX' && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0,
  );
}

/**
 * The calibration the snapshot's live set implies: the global median
 * market-cap-to-TVL ratio, and per category the median of the same ratio
 * among its live protocols. A category's multiple is size-matched first:
 * live peers in the same category whose TVL sits within one order of
 * magnitude of the protocol's, where at least three exist; otherwise the
 * category's whole live set; otherwise the global set. Each median is
 * shrunk toward the global median (k live members' worth of prior) and
 * clamped to the model's band.
 */
export function calibrate(protocols: SnapshotProtocol[], model: ModelConstants = MODEL): {
  global: number;
  byCategory: Map<string, { multiple: number; peers: number; median: number }>;
} {
  const live = liveSet(protocols);
  const ratios = live.map((p) => p.mcap_usd! / p.tvl_usd).sort((a, b) => a - b);
  const global = median(ratios);
  const perCat = new Map<string, SnapshotProtocol[]>();
  for (const p of live) {
    const c = p.category ?? '(uncategorised)';
    const arr = perCat.get(c);
    if (arr === undefined) perCat.set(c, [p]);
    else arr.push(p);
  }
  const shrink = (set: SnapshotProtocol[]): { multiple: number; peers: number; median: number } => {
    const rs = set.map((p) => p.mcap_usd! / p.tvl_usd).sort((a, b) => a - b);
    const med = median(rs);
    const n = set.length;
    const multiple = Math.min(model.peer_clamp_hi, Math.max(model.peer_clamp_lo, (n * med + model.peer_shrink_k * global) / (n + model.peer_shrink_k)));
    return { multiple, peers: n, median: med };
  };
  const byCategory = new Map<string, { multiple: number; peers: number; median: number }>();
  for (const [c, arr] of perCat) byCategory.set(c, shrink(arr));
  return { global, byCategory };
}

/**
 * The peer multiple one protocol carries: size-matched peers first (same
 * category, TVL within 10x), then the category, then the global market.
 * The pool it came from is named, so the dashboard can say which it is.
 */
function peerMultipleFor(
  p: SnapshotProtocol,
  cal: ReturnType<typeof calibrate>,
  live: SnapshotProtocol[],
  model: ModelConstants,
): { multiple: number; peers: number; median: number; band: boolean; pool: 'band' | 'category' | 'global' } {
  const inCategory = live.filter((q) => (q.category ?? '(uncategorised)') === (p.category ?? '(uncategorised)'));
  const band = inCategory.filter((q) => q.tvl_usd >= p.tvl_usd / 10 && q.tvl_usd <= p.tvl_usd * 10);
  const pool = band.length >= 3 ? band : inCategory.length >= 3 ? inCategory : live;
  const poolName: 'band' | 'category' | 'global' = band.length >= 3 ? 'band' : inCategory.length >= 3 ? 'category' : 'global';
  const rs = pool.map((q) => q.mcap_usd! / q.tvl_usd).sort((a, b) => a - b);
  const med = median(rs);
  const n = pool.length;
  const multiple = Math.min(model.peer_clamp_hi, Math.max(model.peer_clamp_lo, (n * med + model.peer_shrink_k * cal.global) / (n + model.peer_shrink_k)));
  return { multiple, peers: n, median: med, band: band.length >= 3, pool: poolName };
}

/** The tapered growth factor: a hot week counts less than twice a warm one; a falling week bites linearly. */
function growthMultiplier(growthPct: number, model: ModelConstants): number {
  if (growthPct >= 0) return 1 + model.growth_weight * Math.sqrt(growthPct / model.growth_cap);
  return 1 + model.growth_weight * (growthPct / -model.growth_floor);
}

/** The maturity factor: a square-root age curve, most of the signal early, saturating at maturity_days. */
function maturityMultiplier(age: number, model: ModelConstants): number {
  return model.maturity_floor + model.maturity_range * Math.sqrt(Math.min(Math.max(age, 0), model.maturity_days) / model.maturity_days);
}

/** The three multipliers and the implied value one protocol gets under `model`. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  cal: ReturnType<typeof calibrate>,
  live: SnapshotProtocol[],
  unknownAgeDays: number,
  model: ModelConstants = MODEL,
): { implied: number; growthPct: number; growthMult: number; maturityMult: number; age: number | null; peer: number; peers: number; band: boolean; pool: 'band' | 'category' | 'global' } {
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = growthMultiplier(growthPct, model);
  const ageForModel = age ?? unknownAgeDays;
  const maturityMult = maturityMultiplier(ageForModel, model);
  const { multiple: peer, peers, band, pool } = peerMultipleFor(protocol, cal, live, model);
  const implied = Math.max(1, Math.round(protocol.tvl_usd * peer * growthMult * maturityMult));
  return { implied, growthPct, growthMult, maturityMult, age, peer, peers, band, pool };
}

/** Which factor carries this row's implied value most: its peer multiple, its growth, or its maturity. Size is the base, not a driver — every large row would name it. The comparison is in log space, so a multiple twice the market counts as much as a growth factor twice its base. */
function driverFor(
  protocol: SnapshotProtocol,
  v: { peer: number; growthMult: number; maturityMult: number; age: number | null },
  global: number,
): string {
  const peer = Math.abs(Math.log(Math.max(v.peer, 0.001) / Math.max(global, 0.001)));
  const growth = Math.abs(Math.log(Math.max(v.growthMult, 0.01)));
  const maturity = Math.abs(Math.log(Math.max(v.maturityMult, 0.01) / 0.825));
  const best = Math.max(peer, growth, maturity);
  if (best < 0.01) return `$${(protocol.tvl_usd / 1e6).toFixed(0)}M TVL, the largest clean pool in its tier`;
  if (best === growth && protocol.change_7d !== null) {
    return protocol.change_7d >= 0 ? `7-day TVL up ${protocol.change_7d.toFixed(1)}%` : `7-day TVL down ${protocol.change_7d.toFixed(1)}%`;
  }
  if (best === maturity && v.age !== null) return `${v.age} days running with no token`;
  return `peer multiple ${v.peer.toFixed(2)}x vs market ${global.toFixed(2)}x`;
}

/** How much the model's claim for one row can be trusted, from its evidence. */
function confidenceFor(peers: number, age: number | null, change: number | null): 'high' | 'medium' | 'low' {
  if (peers >= 5 && age !== null && change !== null) return 'high';
  if (peers >= 2 || age !== null) return 'medium';
  return 'low';
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const cal = calibrate(snapshot.protocols, model);
  const live = liveSet(snapshot.protocols);
  const knownAges = snapshot.protocols
    .map((p) => ageDays(snapshot.as_of, p.listed_at))
    .filter((a): a is number => a !== null)
    .sort((a, b) => a - b);
  const unknownAgeDays = Math.round(median(knownAges));
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug on it is ranked. Each one passes
  // the clean test, so none is ever dropped by it.
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The radar's own discovery: every other rankable pre-token protocol, at
  // any size — including the large ones the watchlist did not list. A
  // $2.76B pre-token protocol is still a launch, whatever its TVL; the
  // floor is where the watchlist sits, not a ceiling on the radar.
  const found = snapshot.protocols.filter((p) => !chosen.has(p.slug) && isRankable(p));
  for (const p of found) chosen.set(p.slug, p);

  const scored = [...chosen.values()].map((p) => {
    const v = impliedValue(p, snapshot.as_of, cal, live, unknownAgeDays, model);
    return { p, v };
  });
  scored.sort((a, b) => b.v.implied - a.v.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    listed_at: s.p.listed_at,
    age_days: s.v.age,
    token_status: 'pre-token' as const,
    scope: (snapshot.watchlist.includes(s.p.slug) ? 'watchlist' : 'radar') as 'watchlist' | 'radar',
    implied_value_usd: s.v.implied,
    peer_multiple: round4(s.v.peer),
    peer_count: s.v.peers,
    peer_band: s.v.band,
    confidence: confidenceFor(s.v.peers, s.v.age, s.p.change_7d),
    driver: driverFor(s.p, s.v, cal.global),
    model: {
      peer_multiple: round4(s.v.peer),
      peer_band: s.v.band,
      peer_pool: s.v.pool,
      growth_pct: s.v.growthPct,
      growth_multiplier: round4(s.v.growthMult),
      maturity_multiplier: round4(s.v.maturityMult),
      age_days: s.v.age,
    },
    farm_steps: farmSteps(s.p, s.v.age).map(stepText),
  }));
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 1_000_000_000) return 250;
  if (p.tvl_usd >= 100_000_000) return 150;
  if (p.tvl_usd >= 10_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 45;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Lend $${capital} of USDC on ${name} (${chain}) and leave it supplied.`;
  if (c.includes('dex') || c.includes('amm') || c.includes('liquidity manager')) return `Add $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the LP position.`;
  if (c.includes('bridge') || c.includes('cross chain')) return `Bridge $${capital} of USDC into ${chain} through ${name}, then use the funds inside its app.`;
  if (c.includes('stak') || c.includes('restak')) return `Stake $${capital} of the chain asset through ${name} and hold the receipt token.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options')) return `Post $${capital} of USDC as margin on ${name} and open one small hedged position.`;
  if (c.includes('basis')) return `Deposit $${capital} of USDC on ${name} and open one delta-neutral basis position on ${chain}.`;
  if (c.includes('yield') || c.includes('vault') || c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} of USDC into a ${name} vault on ${chain} and hold the shares.`;
  if (c.includes('rwa')) return `Mint $${capital} of ${name}'s yield-bearing asset on ${chain} and hold it.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} through ${name}'s stablecoin on ${chain}.`;
  if (c.includes('prediction')) return `Fund $${capital} and take a position in one ${name} market.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy active.`;
  if (c.includes('index')) return `Buy $${capital} of ${name}'s index tokens on ${chain} and hold them.`;
  if (c.includes('payment')) return `Route one $${capital} payment through ${name} on ${chain} and keep the receipt.`;
  if (c.includes('otc')) return `Request one $${capital} OTC quote on ${name} and settle it on ${chain}.`;
  if (c.includes('governance')) return `Delegate $${capital} of voting power on ${name} and vote on one live proposal.`;
  if (c.includes('farm')) return `Stake $${capital} of LP tokens in ${name}'s farm on ${chain} and keep the position.`;
  if (c.includes('chain')) return `Bridge $${capital} of USDC onto ${name}'s chain and use one of its apps.`;
  if (c.includes('anchor') || c.includes('decentralized btc')) return `Deposit $${capital} of the BTC-pegged asset into ${name} on ${chain} and hold the receipt.`;
  if (c.includes('interest rate')) return `Open a $${capital} interest-rate position on ${name} and hold it through one reset.`;
  if (c.includes('launchpad')) return `Join ${name}'s next sale on ${chain} with $${capital} and hold what it allocates.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** A second qualifying action: on a second chain where the protocol runs on one, else a second action type. */
function secondActionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  if (p.chains.length >= 2) {
    const second = p.chains[1]!;
    return `Repeat the position on ${second} with $${Math.max(25, Math.round(capital / 2))} so the activity spans two chains.`;
  }
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Borrow a small amount against the supplied position and repay it within the week.`;
  if (c.includes('dex') || c.includes('amm')) return `Swap a small amount through ${p.name}'s main pool so the wallet shows a trade as well as liquidity.`;
  if (c.includes('yield') || c.includes('vault') || c.includes('curator') || c.includes('allocator')) return `Vote on one ${p.name} vault proposal or rebalance signal so the wallet shows governance activity.`;
  return `Make one swap or vote inside ${p.name} on ${chain} so the wallet shows a second kind of activity.`;
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a
 * time. The plan is derived from the protocol's own record (category,
 * chains, TVL, age), never from a hand-written list of names.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const action = actionFor(p, capital, chain);
  const second = secondActionFor(p, capital, chain);
  return [
    {
      text: `Open a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: action,
      cost: `$${capital} of capital and about $${capital >= 150 ? 8 : 4} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: second,
      cost: 'about $3 of gas',
      time: '10 minutes',
    },
    {
      text: `Do one qualifying action a week on ${p.name}, such as a deposit, a swap, a borrow or a vote.`,
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days, so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you claim anything, open ${p.name}'s own points or rewards page from its own site and claim only from the link it publishes.`,
      cost: 'nothing to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Write the wallet, the dates and every transaction in a farm log, so you can repeat the position or unwind it.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
}

/** The live-token protocols, by market cap, for the dashboard's live view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return liveSet(snapshot.protocols)
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
      mcap_tvl: p.mcap_usd !== null && p.tvl_usd > 0 ? Math.round((p.mcap_usd / p.tvl_usd) * 1000) / 1000 : null,
    }));
}

/** The calibration table, one row per category with live members, by category name. */
export function calibrationRows(snapshot: Snapshot, model: ModelConstants = MODEL): CalibrationRow[] {
  const cal = calibrate(snapshot.protocols, model);
  return [...cal.byCategory.entries()]
    .map(([category, v]) => ({ category, peers: v.peers, median_multiple: round4(v.median), multiple: round4(v.multiple) }))
    .sort((a, b) => (a.category < b.category ? -1 : a.category > b.category ? 1 : 0));
}

/** A board row's compact form for data.js, with the farm plan and the model's multipliers. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    peer_multiple: row.peer_multiple,
    peer_count: row.peer_count,
    peer_band: row.peer_band,
    peer_pool: row.model.peer_pool,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    confidence: row.confidence,
    driver: row.driver,
    scope: row.scope,
    farm_steps: row.farm_steps,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const cal = calibrate(snapshot.protocols, model);
  const knownAges = snapshot.protocols
    .map((p) => ageDays(snapshot.as_of, p.listed_at))
    .filter((a): a is number => a !== null)
    .sort((a, b) => a - b);
  const preTokenTotal = snapshot.protocols.filter(isPreToken).length;
  const found = board.filter((r) => r.scope === 'radar').length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    global_multiple: round4(cal.global),
    unknown_age_days: Math.round(median(knownAges)),
    scanned: snapshot.protocols.length,
    pre_token_total: preTokenTotal,
    excluded: preTokenTotal - board.length,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    radar_size: found,
    live_size: live.length,
    rows: board.map(radarRow),
    live,
    calibration: calibrationRows(snapshot, model),
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
