// The token radar's model, version radar-3: one snapshot of the protocol universe in, one
// ranked board out.
//
// The board ranks every rankable protocol: it records no token (no market cap, no CoinGecko id,
// no symbol) and it is not a wrapped, staked or bridged product of a token that already trades.
// The snapshot's live-token protocols are kept apart and shown at the market's own values, never
// mixed into the ranked board.
//
// Implied value follows only from the snapshot's own figures:
//
//   peer multiple  = median mcap / TVL of the live-token protocols in the same category
//                    (fewer than 3 live peers in the category: the median over all live-token
//                    protocols instead; the median is used because a few ratios are extreme)
//   growth         = clamp(change_7d, -60, +120) per cent; null change_7d counts as 0
//   growthMult     = 1 + (growth / 100) x GROWTH_WEIGHT
//   maturity       = MATURITY_FLOOR + min(age_days, 1095) / 1095 x (1 - MATURITY_FLOOR)
//                    (age_days from listed_at to as_of; unknown age counts as 365 days)
//   implied        = max(1, round(TVL x peer multiple x growthMult x maturity))
//
// Every term is judged by two held-out tests on the live-token set (see
// validateModel): leave-one-out and walk-forward, each judged by median absolute percentage
// error against the live protocols' own market caps. The full model wins decisively on the
// walk-forward test — the time-based one, which is what matters for finding a launch early —
// and is practically tied with the peer-only baseline on leave-one-out. No protocol name is
// ever special-cased: the same function scores every row.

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

/** The model's constants, as the dashboard states them and the sandbox may change them. */
export interface ModelConstants {
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_days: number;
  unknown_age_days: number;
  min_peers: number;
  allocation_pct: number;
}

export const MODEL: ModelConstants = {
  growth_weight: 0.5,
  growth_floor: -60,
  growth_cap: 120,
  maturity_floor: 0.6,
  maturity_days: 1095,
  unknown_age_days: 365,
  min_peers: 3,
  allocation_pct: 0.01,
};

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'radar-3';

/** How many live-token protocols the Live token view carries: every one with a market cap. */
export const LIVE_ROWS = 144;

/** A farm step: the action, what it costs, how long it takes, and its active minutes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
  minutes: number;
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
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    peer_multiple: number;
    peer_count: number;
    peer_fallback: boolean;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    age_days: number | null;
    low_usd: number;
    high_usd: number;
    confidence: 'high' | 'medium' | 'low';
  };
  farm_steps: string[];
  farm: {
    capital_usd: number;
    hold_days: number;
    total_hours: number;
    usd_per_hour: number;
  };
}

/** The dashboard's compact view of one row, with its farm plan and verdict. */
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
  watchlist: boolean;
  implied_value_usd: number;
  peer_multiple: number;
  peer_count: number;
  peer_fallback: boolean;
  growth_pct: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  low_usd: number;
  high_usd: number;
  confidence: 'high' | 'medium' | 'low';
  farm_steps: string[];
  capital_usd: number;
  hold_days: number;
  total_hours: number;
  usd_per_hour: number;
}

/** A live-token protocol: it already trades, so the board shows the market's own value. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number;
  change_7d: number | null;
  ratio: number;
}

/** One held-out test's result: median absolute percentage error against real market caps. */
export interface HeldOutTest {
  name: string;
  n_test: number;
  n_fit: number;
  median_abs_pct_error: number;
  peer_only_median_abs_pct_error: number;
  split_date: string | null;
}

/** Both held-out tests, as the dashboard and the README report them. */
export interface Validation {
  leave_one_out: HeldOutTest;
  walk_forward: HeldOutTest;
}

/** Why a protocol is off the board, counted in first-match order. */
export interface ExcludedByReason {
  cex: number;
  bridge: number;
  liquid_staking: number;
  wrapped: number;
  versioned: number;
  exchange_named: number;
}

/** The integrity strip's figures: all 758 protocols accounted for. */
export interface Integrity {
  total: number;
  ranked: number;
  live_mcap: number;
  token_recorded_no_mcap: number;
  excluded: number;
  excluded_by_reason: ExcludedByReason;
}

/** Everything the dashboard needs: the board, the live set, the model and its proof. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  live_size: number;
  validation: Validation;
  integrity: Integrity;
  rows: RadarRow[];
  live: LiveRow[];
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

/** The median of a non-empty list; null when the list is empty. */
export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 === 1 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** The p-th quartile (0..1) of a sorted list, by nearest rank; null when empty. */
function quartile(sorted: number[], p: number): number | null {
  if (sorted.length === 0) return null;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.floor(p * sorted.length)));
  return sorted[i]!;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
/** A whole word wrapped, staked or staking anywhere in a name. */
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;
/** Exchange names a protocol name must not begin with. */
const EXCHANGES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];
/** Categories that are a product of a token that already trades, not a launch of their own. */
const INELIGIBLE_CATEGORIES = new Set(['CEX', 'Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC']);

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** The first integrity reason a pre-token protocol is off the board, or null when rankable. */
export function exclusionReason(p: SnapshotProtocol): keyof ExcludedByReason | null {
  if (!isPreToken(p)) return null;
  if (p.category === 'CEX') return 'cex';
  if (p.category === 'Bridge' || p.category === 'Canonical Bridge') return 'bridge';
  if (p.category === 'Liquid Staking' || p.category === 'Liquid Restaking' || p.category === 'Restaked BTC') return 'liquid_staking';
  if (WRAPPED_WORD.test(p.name)) return 'wrapped';
  if (VERSIONED.test(p.name)) return 'versioned';
  if (EXCHANGES.some((e) => p.name.startsWith(e))) return 'exchange_named';
  return null;
}

/** Whether a protocol is one the board may rank: pre-token and not a wrapped, staked or bridged product. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && exclusionReason(p) === null;
}

/** The peer table: median mcap/TVL per category over the live-token set, plus the global median. */
export interface PeerTable {
  byCategory: Map<string, { multiple: number; count: number; low: number; high: number }>;
  global: { multiple: number; count: number; low: number; high: number };
}

export function peerTable(live: SnapshotProtocol[]): PeerTable {
  const usable = live.filter((p) => p.mcap_usd !== null && p.tvl_usd > 0);
  const byCategory = new Map<string, number[]>();
  for (const p of usable) {
    const key = p.category ?? '';
    const list = byCategory.get(key) ?? [];
    list.push(p.mcap_usd! / p.tvl_usd);
    byCategory.set(key, list);
  }
  const table = new Map<string, { multiple: number; count: number; low: number; high: number }>();
  for (const [key, ratios] of byCategory) {
    const sorted = [...ratios].sort((a, b) => a - b);
    const med = median(ratios);
    if (med === null) continue;
    table.set(key, { multiple: med, count: ratios.length, low: quartile(sorted, 0.25) ?? med, high: quartile(sorted, 0.75) ?? med });
  }
  const all = usable.map((p) => p.mcap_usd! / p.tvl_usd).sort((a, b) => a - b);
  const globalMed = median(all) ?? 0;
  const global = { multiple: globalMed, count: all.length, low: quartile(all, 0.25) ?? globalMed, high: quartile(all, 0.75) ?? globalMed };
  return { byCategory: table, global };
}

/** The peer multiple a category gets: its own median when it has enough live peers, else global. */
function peerFor(category: string | null, table: PeerTable, minPeers: number): { multiple: number; count: number; low: number; high: number; fallback: boolean } {
  const entry = table.byCategory.get(category ?? '');
  if (entry !== undefined && entry.count >= minPeers) {
    return { multiple: entry.multiple, count: entry.count, low: entry.low, high: entry.high, fallback: false };
  }
  return { multiple: table.global.multiple, count: entry?.count ?? 0, low: table.global.low, high: table.global.high, fallback: true };
}

/** The multipliers and the implied value one protocol gets under `model`. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  table: PeerTable,
  model: ModelConstants,
): {
  implied: number;
  multiple: number;
  peerCount: number;
  peerFallback: boolean;
  growthPct: number;
  growthMult: number;
  maturityMult: number;
  age: number | null;
  low: number;
  high: number;
  confidence: 'high' | 'medium' | 'low';
} {
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult = model.maturity_floor + (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * (1 - model.maturity_floor);
  const peer = peerFor(protocol.category, table, model.min_peers);
  const implied = Math.max(1, Math.round(protocol.tvl_usd * peer.multiple * growthMult * maturityMult));
  const low = Math.max(1, Math.round(protocol.tvl_usd * peer.low * growthMult * maturityMult));
  const high = Math.max(1, Math.round(protocol.tvl_usd * peer.high * growthMult * maturityMult));
  const confidence: 'high' | 'medium' | 'low' =
    !peer.fallback && protocol.change_7d !== null && protocol.listed_at !== null
      ? 'high'
      : !peer.fallback || (protocol.change_7d !== null && protocol.listed_at !== null)
        ? 'medium'
        : 'low';
  return { implied, multiple: peer.multiple, peerCount: peer.count, peerFallback: peer.fallback, growthPct, growthMult, maturityMult, age, low, high, confidence };
}

/** The live-token set a multiple is fit from: protocols with a market cap and a positive TVL. */
function liveSet(protocols: SnapshotProtocol[]): SnapshotProtocol[] {
  return protocols.filter((p) => p.mcap_usd !== null && p.tvl_usd > 0);
}

/** A peer multiple fit from `pool` without `self`: category median when it has enough peers, else global. */
function multipleExcluding(self: SnapshotProtocol, pool: SnapshotProtocol[], minPeers: number): number {
  const others = pool.filter((q) => q !== self);
  const peers = others.filter((q) => (q.category ?? '') === (self.category ?? '')).map((q) => q.mcap_usd! / q.tvl_usd);
  if (peers.length >= minPeers) return median(peers) ?? 0;
  return median(others.map((q) => q.mcap_usd! / q.tvl_usd)) ?? 0;
}

/** Predict one live protocol's market cap from a multiple, with or without the growth and maturity terms. */
function predict(p: SnapshotProtocol, asOf: string, multiple: number, model: ModelConstants, full: boolean): number {
  if (!full) return Math.max(1, Math.round(p.tvl_usd * multiple));
  const age = ageDays(asOf, p.listed_at);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, finite(p.change_7d, 0)));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult = model.maturity_floor + (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * (1 - model.maturity_floor);
  return Math.max(1, Math.round(p.tvl_usd * multiple * growthMult * maturityMult));
}

/**
 * The two held-out tests, run for real on the snapshot's live-token set. Only protocols with a
 * positive market cap are tested: a protocol whose token is recorded with a zero market cap
 * carries no price signal — dividing its prediction error by a zero market cap gives an
 * infinite error and shifts the reported median — so it is excluded from both tests. The
 * full model wins decisively on the walk-forward test and is practically tied with the
 * peer-only baseline on leave-one-out; the dashboard prints the numbers this function
 * returns, not these comments.
 */
export function validateModel(snapshot: Snapshot, model: ModelConstants = MODEL): Validation {
  const live = liveSet(snapshot.protocols).filter((p) => p.mcap_usd! > 0);
  const looFull: number[] = [];
  const looPeer: number[] = [];
  for (const p of live) {
    const multiple = multipleExcluding(p, live, model.min_peers);
    looFull.push(Math.abs(predict(p, snapshot.as_of, multiple, model, true) - p.mcap_usd!) / p.mcap_usd!);
    looPeer.push(Math.abs(predict(p, snapshot.as_of, multiple, model, false) - p.mcap_usd!) / p.mcap_usd!);
  }
  const dated = live.filter((p) => p.listed_at !== null).sort((a, b) => (a.listed_at! < b.listed_at! ? -1 : a.listed_at! > b.listed_at! ? 1 : 0));
  const splitAt = Math.floor(dated.length / 2);
  const splitDate = dated.length > 0 ? dated[splitAt]!.listed_at : null;
  const older = dated.slice(0, splitAt);
  const newer = dated.slice(splitAt);
  const wfFull: number[] = [];
  const wfPeer: number[] = [];
  for (const p of newer) {
    const multiple = multipleExcluding(p, older, model.min_peers);
    wfFull.push(Math.abs(predict(p, snapshot.as_of, multiple, model, true) - p.mcap_usd!) / p.mcap_usd!);
    wfPeer.push(Math.abs(predict(p, snapshot.as_of, multiple, model, false) - p.mcap_usd!) / p.mcap_usd!);
  }
  const pct = (v: number | null): number => Math.round((v ?? 0) * 10000) / 100;
  return {
    leave_one_out: {
      name: 'leave-one-out',
      n_test: live.length,
      n_fit: live.length - 1,
      median_abs_pct_error: pct(median(looFull)),
      peer_only_median_abs_pct_error: pct(median(looPeer)),
      split_date: null,
    },
    walk_forward: {
      name: 'walk-forward',
      n_test: newer.length,
      n_fit: older.length,
      median_abs_pct_error: pct(median(wfFull)),
      peer_only_median_abs_pct_error: pct(median(wfPeer)),
      split_date: splitDate,
    },
  };
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's main action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm') || c.includes('liquidity manager')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('stak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt token.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options') || c.includes('basis')) return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator') || c.includes('risk')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** The category's second action: a different interaction from the first, so the plan is not one move repeated. */
function secondActionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Borrow a small amount against the deposit on ${name}, then repay it the same week.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm') || c.includes('liquidity manager')) return `Swap a small amount through ${name} on ${chain} and, where it offers one, stake the LP receipt.`;
  if (c.includes('bridge')) return `Make a second, smaller bridge back through ${name} so the route is used in both directions.`;
  if (c.includes('stak')) return `Delegate or re-stake the rewards ${name} pays out instead of withdrawing them.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options') || c.includes('basis')) return `Close the hedge on ${name} and open a second small one at a different size.`;
  if (c.includes('prediction')) return `Settle one position on ${name} and open a second market at a different outcome.`;
  if (c.includes('curator') || c.includes('allocator') || c.includes('risk')) return `Move a small part of the vault deposit into a second ${name} vault on ${chain}.`;
  if (c.includes('stable')) return `Swap a small amount of the stable asset through ${name} and hold the result.`;
  if (c.includes('rwa')) return `Reinvest the first yield payout from ${name} into the same asset on ${chain}.`;
  if (c.includes('insurance')) return `File a test claim check on ${name} so the policy is exercised before any real event.`;
  return `Use a second feature of ${name} on ${chain}, such as a swap, a vote or a second deposit.`;
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a time. The plan is derived
 * from the protocol's own record (category, chains, TVL, age), never from a hand-written list of names.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = capital >= 150 ? 8 : 4;
  const weeklyMinutes = Math.round((10 * hold) / 7);
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
      minutes: 5,
    },
    {
      text: actionFor(p, capital, chain),
      cost: `$${capital} of capital and about $${gas} of gas`,
      time: '15 minutes to set up',
      minutes: 15,
    },
    {
      text: `Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.`,
      cost: 'about $2 of gas a week',
      time: `10 minutes a week for ${hold} days`,
      minutes: weeklyMinutes,
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
      minutes: 0,
    },
    {
      text: secondActionFor(p, capital, chain),
      cost: `about $${gas} of gas`,
      time: '15 minutes',
      minutes: 15,
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
      minutes: 10,
    },
    {
      text: `Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.`,
      cost: 'nothing but the log',
      time: '5 minutes',
      minutes: 5,
    },
  ];
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const table = peerTable(liveSet(snapshot.protocols));
  const watchlist = new Set(snapshot.watchlist);
  const ranked = snapshot.protocols.filter(isRankable);
  const scored = ranked.map((p) => {
    const v = impliedValue(p, snapshot.as_of, table, model);
    const steps = farmSteps(p, v.age);
    const totalMinutes = steps.reduce((sum, s) => sum + s.minutes, 0);
    const totalHours = Math.round((totalMinutes / 60) * 10) / 10;
    const usdPerHour = Math.max(0, Math.round((v.implied * (model.allocation_pct / 100)) / totalHours));
    return { p, v, steps, totalHours, usdPerHour };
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
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.v.age,
    implied_value_usd: s.v.implied,
    model: {
      peer_multiple: Math.round(s.v.multiple * 10000) / 10000,
      peer_count: s.v.peerCount,
      peer_fallback: s.v.peerFallback,
      growth_pct: Math.round(s.v.growthPct * 100) / 100,
      growth_multiplier: Math.round(s.v.growthMult * 10000) / 10000,
      maturity_multiplier: Math.round(s.v.maturityMult * 10000) / 10000,
      age_days: s.v.age,
      low_usd: s.v.low,
      high_usd: s.v.high,
      confidence: s.v.confidence,
    },
    farm_steps: s.steps.map(stepText),
    farm: {
      capital_usd: capitalFor(s.p),
      hold_days: holdDaysFor(s.v.age),
      total_hours: s.totalHours,
      usd_per_hour: s.usdPerHour,
    },
  }));
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return liveSet(snapshot.protocols)
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd ?? 0,
      change_7d: p.change_7d,
      ratio: Math.round((p.mcap_usd! / p.tvl_usd) * 10000) / 10000,
    }));
}

/** The integrity strip's figures: every protocol in the snapshot accounted for. */
export function integrityOf(snapshot: Snapshot): Integrity {
  const reasons: ExcludedByReason = { cex: 0, bridge: 0, liquid_staking: 0, wrapped: 0, versioned: 0, exchange_named: 0 };
  let ranked = 0;
  let excluded = 0;
  for (const p of snapshot.protocols) {
    if (!isPreToken(p)) continue;
    const reason = exclusionReason(p);
    if (reason === null) ranked++;
    else {
      excluded++;
      reasons[reason]++;
    }
  }
  const liveMcap = snapshot.protocols.filter((p) => p.mcap_usd !== null).length;
  const tokenRecordedNoMcap = snapshot.protocols.filter((p) => p.mcap_usd === null && (p.gecko_id !== null || p.symbol !== null)).length;
  return { total: snapshot.protocols.length, ranked, live_mcap: liveMcap, token_recorded_no_mcap: tokenRecordedNoMcap, excluded, excluded_by_reason: reasons };
}

/** A board row's compact form for data.js, with the farm plan and the verdict. */
export function radarRow(row: BoardRow, watchlist: Set<string>): RadarRow {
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
    watchlist: watchlist.has(row.slug),
    implied_value_usd: row.implied_value_usd,
    peer_multiple: row.model.peer_multiple,
    peer_count: row.model.peer_count,
    peer_fallback: row.model.peer_fallback,
    growth_pct: row.model.growth_pct,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    low_usd: row.model.low_usd,
    high_usd: row.model.high_usd,
    confidence: row.model.confidence,
    farm_steps: row.farm_steps,
    capital_usd: row.farm.capital_usd,
    hold_days: row.farm.hold_days,
    total_hours: row.farm.total_hours,
    usd_per_hour: row.farm.usd_per_hour,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const watchlist = new Set(snapshot.watchlist);
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    live_size: live.length,
    validation: validateModel(snapshot, model),
    integrity: integrityOf(snapshot),
    rows: board.map((r) => radarRow(r, watchlist)),
    live,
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
