import rawMetaStats from './s19MetaStats.json';
import { CHAMPIONS } from './dataset';
import type {
  Champion,
  MetaCompRanking,
  MetaStatsSnapshot,
  MetaTier,
  MetaTraitStat,
  MetaUnitStat,
} from '../engine/types';

export const DEFAULT_META_STATS = rawMetaStats as MetaStatsSnapshot;

const META_CACHE_KEY = 'tft_s19_meta_stats_cache_v1';
const CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const PRIOR_GAMES = 300;

const COMPS_DATA_URL = 'https://api-hc.metatft.com/tft-comps-api/comps_data';
const COMPS_STATS_URL = 'https://api-hc.metatft.com/tft-comps-api/comps_stats';
const TRAIT_STATS_URL =
  'https://api-hc.metatft.com/tft-stat-api/traits?queue=1100&patch=current&days=2&rank=CHALLENGER,DIAMOND,GRANDMASTER,MASTER&permit_filter_adjustment=true';
const UNIT_STATS_URL =
  'https://api-hc.metatft.com/tft-stat-api/units?queue=1100&patch=current&days=2&rank=CHALLENGER,DIAMOND,GRANDMASTER,MASTER&permit_filter_adjustment=true';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function calcPlacementStats(places: unknown) {
  if (!Array.isArray(places) || places.length < 8) return null;
  let games = 0;
  let sumPlace = 0;
  let top4 = 0;
  for (let i = 0; i < 8; i++) {
    const cnt = Number(places[i]) || 0;
    games += cnt;
    sumPlace += cnt * (i + 1);
    if (i < 4) top4 += cnt;
  }
  if (games <= 0) return null;
  const avgPlace = sumPlace / games;
  const smoothedAvg = (sumPlace + 4.5 * PRIOR_GAMES) / (games + PRIOR_GAMES);
  return {
    games,
    avgPlace: Number(avgPlace.toFixed(2)),
    smoothedAvg: Number(smoothedAvg.toFixed(3)),
    top4Rate: Number((top4 / games).toFixed(4)),
    winRate: Number(((Number(places[0]) || 0) / games).toFixed(4)),
    strengthScore: Number(clamp((4.5 - smoothedAvg) * 100, -60, 80).toFixed(1)),
  };
}

function assignQuantileTiers<T extends { smoothedAvg: number; tier: MetaTier }>(items: T[]): T[] {
  const sorted = [...items].sort((a, b) => a.smoothedAvg - b.smoothedAvg);
  const n = sorted.length;
  for (let i = 0; i < n; i++) {
    const ratio = (i + 1) / Math.max(1, n);
    if (ratio <= 0.18) sorted[i].tier = 'S';
    else if (ratio <= 0.48) sorted[i].tier = 'A';
    else if (ratio <= 0.78) sorted[i].tier = 'B';
    else sorted[i].tier = 'C';
  }
  return sorted;
}

function compTierByAvg(smoothedAvg: number): MetaTier {
  if (smoothedAvg <= 4.2) return 'S';
  if (smoothedAvg <= 4.42) return 'A';
  if (smoothedAvg <= 4.65) return 'B';
  return 'C';
}

function isTankRole(champ: Champion | undefined): boolean {
  return Boolean(champ && (champ.role.includes('坦克') || champ.name === '努努和威朗普'));
}

export function loadCachedMetaStats(): MetaStatsSnapshot {
  try {
    const raw = localStorage.getItem(META_CACHE_KEY);
    if (!raw) return DEFAULT_META_STATS;
    const parsed = JSON.parse(raw) as MetaStatsSnapshot;
    const age = Date.now() - new Date(parsed.updatedAt).getTime();
    if (
      age >= 0 &&
      age < CACHE_TTL_MS &&
      Array.isArray(parsed.compRankings) &&
      parsed.compRankings.length > 0 &&
      Array.isArray(parsed.traitStats) &&
      Array.isArray(parsed.unitStats)
    ) {
      return parsed;
    }
  } catch {
    // ignore storage / parse errors
  }
  return DEFAULT_META_STATS;
}

export async function fetchLiveMetaStats(
  baseSnapshot: MetaStatsSnapshot = DEFAULT_META_STATS
): Promise<MetaStatsSnapshot> {
  const [compsDataRes, compsStatsRes, traitStatsRes, unitStatsRes] = await Promise.all([
    fetch(COMPS_DATA_URL).then((r) => {
      if (!r.ok) throw new Error(`comps_data ${r.status}`);
      return r.json();
    }),
    fetch(COMPS_STATS_URL).then((r) => {
      if (!r.ok) throw new Error(`comps_stats ${r.status}`);
      return r.json();
    }),
    fetch(TRAIT_STATS_URL).then((r) => {
      if (!r.ok) throw new Error(`traits ${r.status}`);
      return r.json();
    }),
    fetch(UNIT_STATS_URL).then((r) => {
      if (!r.ok) throw new Error(`units ${r.status}`);
      return r.json();
    }),
  ]);

  const champByLowerId = new Map(CHAMPIONS.map((c) => [c.id.toLowerCase(), c]));
  const traitMetaLower = new Map(
    Object.entries(baseSnapshot.lookups.traitApiToMeta).map(([k, v]) => [k.toLowerCase(), v])
  );
  const itemNameLower = new Map(
    Object.entries(baseSnapshot.lookups.itemApiToName).map(([k, v]) => [k.toLowerCase(), v])
  );

  const parseTraitToken = (rawToken: string) => {
    const m = String(rawToken || '').trim().match(/^(.+)_(\d+)$/);
    const baseApi = m ? m[1] : String(rawToken || '').trim();
    const tierIdx = m ? Number(m[2]) : 1;
    const meta = traitMetaLower.get(baseApi.toLowerCase());
    if (!meta) return null;
    const bp =
      meta.breakpoints[tierIdx - 1] ??
      meta.breakpoints[meta.breakpoints.length - 1] ??
      tierIdx;
    return { baseApi, name: meta.name, breakpoint: bp };
  };

  // Traits
  const rawTraits: MetaTraitStat[] = [];
  for (const row of traitStatsRes?.results || []) {
    const parsed = parseTraitToken(row.trait);
    if (!parsed) continue;
    const stats = calcPlacementStats(row.places);
    if (!stats || stats.games < 200) continue;
    rawTraits.push({
      traitApi: row.trait,
      traitName: parsed.name,
      breakpoint: parsed.breakpoint,
      avgPlace: stats.avgPlace,
      smoothedAvg: stats.smoothedAvg,
      top4Rate: stats.top4Rate,
      winRate: stats.winRate,
      games: stats.games,
      tier: 'B',
      strengthScore: stats.strengthScore,
    });
  }
  const traitStats = assignQuantileTiers(rawTraits);

  // Cluster details & BIS votes
  const clusterDetails = Object.values(
    compsDataRes?.results?.data?.cluster_details || {}
  ) as Record<string, any>[];

  const unitBuildVotes = new Map<string, { items: string[]; score: number }>();
  for (const cluster of clusterDetails) {
    for (const b of cluster.builds || []) {
      const uid = String(b.unit || '').toLowerCase();
      if (!uid || !Array.isArray(b.buildName) || b.buildName.length === 0) continue;
      const itemNames = (b.buildName as string[])
        .map((api) => itemNameLower.get(String(api).toLowerCase()))
        .filter((x): x is string => Boolean(x));
      if (itemNames.length === 0) continue;
      const count = Number(b.count) || 0;
      const avg = Number(b.avg) || 4.5;
      const score = count * Math.max(0.5, 5.2 - avg);
      const cur = unitBuildVotes.get(uid);
      if (!cur || score > cur.score) {
        unitBuildVotes.set(uid, { items: itemNames.slice(0, 3), score });
      }
    }
  }

  // Units
  const rawUnits: MetaUnitStat[] = [];
  for (const row of unitStatsRes?.results || []) {
    const champ = champByLowerId.get(String(row.unit || '').toLowerCase());
    if (!champ) continue;
    const stats = calcPlacementStats(row.places);
    if (!stats || stats.games < 200) continue;
    const bis =
      unitBuildVotes.get(champ.id.toLowerCase())?.items || champ.recommendedItems || [];
    rawUnits.push({
      unitId: champ.id,
      name: champ.name,
      cost: champ.cost,
      avgPlace: stats.avgPlace,
      smoothedAvg: stats.smoothedAvg,
      top4Rate: stats.top4Rate,
      winRate: stats.winRate,
      games: stats.games,
      tier: 'B',
      strengthScore: stats.strengthScore,
      bisItems: bis,
    });
  }
  const unitStats = assignQuantileTiers(rawUnits);

  // Comps
  const statsByCluster = new Map<string, any>();
  let totalSampleGames = 1;
  for (const row of compsStatsRes?.results || []) {
    if (String(row.cluster) === '') {
      totalSampleGames = Number(row.places?.[0]) || 1;
      continue;
    }
    statsByCluster.set(String(row.cluster), row);
  }

  const compRankings: MetaCompRanking[] = [];
  for (const d of clusterDetails) {
    const st = statsByCluster.get(String(d.Cluster));
    if (!st) continue;
    const stats = calcPlacementStats(st.places);
    if (!stats || stats.games < 500) continue;

    const unitIds = String(d.units_string || '')
      .split(',')
      .map((s) => s.trim())
      .map((api) => champByLowerId.get(api.toLowerCase())?.id)
      .filter((x): x is string => Boolean(x));

    const parsedTraits = String(d.traits_string || '')
      .split(',')
      .map((s) => parseTraitToken(s))
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .map((t) => ({ name: t.name, count: t.breakpoint }))
      .sort((a, b) => b.count - a.count);

    const nameParts: string[] = [];
    if (Array.isArray(d.name)) {
      for (const tok of d.name.slice(0, 2)) {
        if (tok.type === 'trait') {
          const tMeta = traitMetaLower.get(String(tok.name || '').toLowerCase());
          if (tMeta) nameParts.push(tMeta.name);
        } else if (tok.type === 'unit') {
          const uMeta = champByLowerId.get(String(tok.name || '').toLowerCase());
          if (uMeta) nameParts.push(uMeta.name);
        }
      }
    }
    const compName =
      nameParts.join(' ') ||
      parsedTraits
        .slice(0, 2)
        .map((t) => t.name)
        .join(' ') ||
      `阵容 ${d.Cluster}`;

    const bestByUnit = new Map<
      string,
      { unitId: string; items: string[]; avgPlace: number; count: number }
    >();
    for (const b of d.builds || []) {
      const champ = champByLowerId.get(String(b.unit || '').toLowerCase());
      if (!champ || !Array.isArray(b.buildName) || b.buildName.length === 0) continue;
      const items = (b.buildName as string[])
        .map((api) => itemNameLower.get(String(api).toLowerCase()))
        .filter((x): x is string => Boolean(x))
        .slice(0, 3);
      if (items.length === 0) continue;
      const cnt = Number(b.count) || 0;
      const prev = bestByUnit.get(champ.id);
      if (!prev || cnt > prev.count) {
        bestByUnit.set(champ.id, {
          unitId: champ.id,
          items,
          avgPlace: Number((Number(b.avg) || stats.avgPlace).toFixed(2)),
          count: cnt,
        });
      }
    }

    const builds = Array.from(bestByUnit.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 4)
      .map(({ unitId, items, avgPlace }) => ({ unitId, items, avgPlace }));

    const buildUnitOrder = builds
      .map((b) => champByLowerId.get(b.unitId.toLowerCase()))
      .filter((x): x is Champion => Boolean(x));
    const allUnits = unitIds
      .map((id) => champByLowerId.get(id.toLowerCase()))
      .filter((x): x is Champion => Boolean(x));
    const prioritised = [
      ...buildUnitOrder,
      ...allUnits
        .filter((u) => !buildUnitOrder.some((b) => b.id === u.id))
        .sort((a, b) => b.cost - a.cost),
    ];

    compRankings.push({
      id: String(d.Cluster),
      name: compName,
      tier: compTierByAvg(stats.smoothedAvg),
      avgPlace: stats.avgPlace,
      smoothedAvg: stats.smoothedAvg,
      top4Rate: stats.top4Rate,
      winRate: stats.winRate,
      pickRate: Number(((stats.games / totalSampleGames) * 8).toFixed(2)),
      games: stats.games,
      levelling: d.levelling || 'Fast 8',
      unitIds,
      traits: parsedTraits,
      coreCarryIds: prioritised
        .filter((u) => !isTankRole(u))
        .slice(0, 2)
        .map((u) => u.id),
      coreTankIds: prioritised
        .filter((u) => isTankRole(u))
        .slice(0, 2)
        .map((u) => u.id),
      builds,
    });
  }
  compRankings.sort((a, b) => a.smoothedAvg - b.smoothedAvg);

  const snapshot: MetaStatsSnapshot = {
    updatedAt: new Date().toISOString(),
    season: baseSnapshot.season,
    patch: baseSnapshot.patch,
    source: 'MetaTFT (钻石+大师+宗师+王者)',
    totalSampleGames,
    lookups: baseSnapshot.lookups,
    traitStats,
    unitStats,
    compRankings: compRankings.slice(0, 36),
  };

  try {
    localStorage.setItem(META_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore quota errors
  }

  return snapshot;
}

export interface MetaStrengthIndex {
  unitScoreMap: Map<string, number>;
  unitStatMap: Map<string, MetaUnitStat>;
  traitBpScoreMap: Map<string, number>;
  unitBisMap: Map<string, string[]>;
}

export function buildMetaStrengthIndex(stats: MetaStatsSnapshot): MetaStrengthIndex {
  const unitScoreMap = new Map<string, number>();
  const unitStatMap = new Map<string, MetaUnitStat>();
  const traitBpScoreMap = new Map<string, number>();
  const unitBisMap = new Map<string, string[]>();

  for (const u of stats.unitStats) {
    unitScoreMap.set(u.unitId, u.strengthScore);
    unitStatMap.set(u.unitId, u);
    if (u.bisItems.length > 0) {
      unitBisMap.set(u.unitId, u.bisItems);
    }
  }

  for (const t of stats.traitStats) {
    traitBpScoreMap.set(`${t.traitName}:${t.breakpoint}`, t.strengthScore);
  }

  return { unitScoreMap, unitStatMap, traitBpScoreMap, unitBisMap };
}
