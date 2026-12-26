import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = resolve(__dirname, '../src/data/s19Data.json');
const META_OUT_PATH = resolve(__dirname, '../src/data/s19MetaStats.json');
const PRIOR_GAMES = 300;

const CORE_ITEM_NAMES = [
  '蓝霸服',
  '朔极之矛',
  '鬼索的狂暴之刃',
  '灭世者的死亡之帽',
  '大天使之杖',
  '珠光护手',
  '适应性头盔',
  '纳什之牙',
  '虚空之杖',
  '莫雷洛秘典',
  '汲取剑',
  '泰坦的坚决',
  '斯特拉克的挑战护手',
  '正义之手',
  '无尽之刃',
  '夜之锋刃',
  '最后的轻语',
  '巨人捕手',
  '水银',
  '狂徒铠甲',
  '石像鬼石板甲',
  '巨龙之爪',
  '棘刺背心',
  '日炎斗篷',
  '振奋盔甲',
  '救赎',
  '冕卫',
  '离子火花',
  '薄暮法袍',
  '坚定之心',
  '圣盾使的誓约',
];

function cleanHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/%i:scaleAD%/g, '物理加成')
    .replace(/%i:scaleAP%/g, '法术加成')
    .replace(/%i:scaleAS%/g, '攻速')
    .replace(/%i:scaleSV%/g, '全能吸血')
    .replace(/%i:scaleHealth%/g, '生命值')
    .replace(/%i:scaleArmor%/g, '护甲')
    .replace(/%i:scaleMR%/g, '魔抗')
    .replace(/%i:scaleDA%/g, '伤害增幅')
    .replace(/%i:scaleDR%/g, '伤害减免')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function splitNames(str) {
  if (!str) return [];
  return String(str)
    .split(/[,，、]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function isUniqueTrait(item) {
  const img = String(item.imagePath || '').toLowerCase();
  if (img.includes('_uniquetrait')) return true;
  if (
    img.includes('indietrait') ||
    img.includes('risingstartrait') ||
    img.includes('superstartrait')
  ) {
    return true;
  }
  const levels = Object.keys(item.level || {})
    .map(Number)
    .filter((n) => n > 0);
  if (levels.length === 1 && levels[0] === 1) {
    return true;
  }
  return false;
}

async function fetchJson(url, retries = 2) {
  let lastErr;
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
      });
      if (!res.ok) {
        throw new Error(`Failed to fetch ${url}: ${res.status}`);
      }
      return await res.json();
    } catch (err) {
      lastErr = err;
      if (i < retries) {
        await new Promise((r) => setTimeout(r, 600 * (i + 1)));
      }
    }
  }
  throw lastErr;
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function calcPlacementStats(places8) {
  const p = Array.isArray(places8) ? places8.slice(0, 8) : [];
  if (p.length < 8) return null;
  let games = 0;
  let sumPlace = 0;
  let top4 = 0;
  for (let i = 0; i < 8; i++) {
    const cnt = Number(p[i]) || 0;
    games += cnt;
    sumPlace += cnt * (i + 1);
    if (i < 4) top4 += cnt;
  }
  if (games <= 0) return null;
  const avgPlace = sumPlace / games;
  const smoothedAvg = (sumPlace + 4.5 * PRIOR_GAMES) / (games + PRIOR_GAMES);
  const strengthScore = Number(clamp((4.5 - smoothedAvg) * 100, -60, 80).toFixed(1));
  return {
    games,
    avgPlace: Number(avgPlace.toFixed(2)),
    smoothedAvg: Number(smoothedAvg.toFixed(3)),
    top4Rate: Number((top4 / games).toFixed(4)),
    winRate: Number(((Number(p[0]) || 0) / games).toFixed(4)),
    strengthScore,
  };
}

function assignQuantileTiers(items) {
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

function compTierByAvg(smoothedAvg) {
  if (smoothedAvg <= 4.2) return 'S';
  if (smoothedAvg <= 4.42) return 'A';
  if (smoothedAvg <= 4.65) return 'B';
  return 'C';
}

function isTankRole(champ) {
  return champ && (String(champ.role || '').includes('坦克') || champ.name === '努努和威朗普');
}

function buildMetaStatsSnapshot({
  version,
  season,
  champions,
  metaRes,
  compsDataRes,
  compsStatsRes,
  traitStatsRes,
  unitStatsRes,
}) {
  const champByLowerId = new Map(champions.map((c) => [c.id.toLowerCase(), c]));
  const traitApiToMeta = {};
  const traitNameByApi = new Map();
  if (metaRes?.traits) {
    for (const t of metaRes.traits) {
      if (!t.apiName || !t.name) continue;
      const bps = Array.isArray(t.effects)
        ? t.effects.map((e) => Number(e.minUnits)).filter((n) => n > 0)
        : [];
      traitApiToMeta[t.apiName] = { name: t.name, breakpoints: bps };
      traitNameByApi.set(t.apiName.toLowerCase(), { name: t.name, breakpoints: bps });
    }
  }

  const itemApiToName = {};
  const itemNameByApi = new Map();
  if (metaRes?.items) {
    for (const it of metaRes.items) {
      if (!it.apiName || !it.name) continue;
      itemApiToName[it.apiName] = it.name;
      itemNameByApi.set(it.apiName.toLowerCase(), it.name);
    }
  }

  const parseTraitToken = (rawToken) => {
    const m = String(rawToken || '').trim().match(/^(.+)_(\d+)$/);
    const baseApi = m ? m[1] : String(rawToken || '').trim();
    const tierIdx = m ? Number(m[2]) : 1;
    const meta = traitNameByApi.get(baseApi.toLowerCase());
    if (!meta) return null;
    const bp =
      meta.breakpoints[tierIdx - 1] ??
      meta.breakpoints[meta.breakpoints.length - 1] ??
      tierIdx;
    return { baseApi, name: meta.name, breakpoint: bp };
  };

  // 1) Trait stats
  const rawTraits = [];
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

  // 2) Unit BIS items aggregated from comps_data builds
  const unitBuildVotes = new Map();
  const clusterDetails = Object.values(compsDataRes?.results?.data?.cluster_details || {});
  for (const cluster of clusterDetails) {
    for (const b of cluster.builds || []) {
      const uid = String(b.unit || '').toLowerCase();
      if (!uid || !Array.isArray(b.buildName) || b.buildName.length === 0) continue;
      const itemNames = b.buildName
        .map((api) => itemNameByApi.get(String(api).toLowerCase()))
        .filter(Boolean);
      if (itemNames.length === 0) continue;
      const cur = unitBuildVotes.get(uid);
      const count = Number(b.count) || 0;
      const avg = Number(b.avg) || 4.5;
      const score = count * Math.max(0.5, 5.2 - avg);
      if (!cur || score > cur.score) {
        unitBuildVotes.set(uid, { items: itemNames.slice(0, 3), avg, score });
      }
    }
  }

  // 3) Unit stats
  const rawUnits = [];
  for (const row of unitStatsRes?.results || []) {
    const champ = champByLowerId.get(String(row.unit || '').toLowerCase());
    if (!champ) continue;
    const stats = calcPlacementStats(row.places);
    if (!stats || stats.games < 200) continue;
    const bis = unitBuildVotes.get(champ.id.toLowerCase())?.items || champ.recommendedItems || [];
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

  // 4) Comps ranking
  const statsByCluster = new Map();
  let totalSampleGames = 1;
  for (const row of compsStatsRes?.results || []) {
    if (String(row.cluster) === '') {
      totalSampleGames = Number(row.places?.[0]) || 1;
      continue;
    }
    statsByCluster.set(String(row.cluster), row);
  }

  const compRankings = [];
  for (const d of clusterDetails) {
    const st = statsByCluster.get(String(d.Cluster));
    if (!st) continue;
    const stats = calcPlacementStats(st.places);
    if (!stats || stats.games < 500) continue;

    const unitIds = String(d.units_string || '')
      .split(',')
      .map((s) => s.trim())
      .map((api) => champByLowerId.get(api.toLowerCase())?.id)
      .filter(Boolean);

    const parsedTraits = String(d.traits_string || '')
      .split(',')
      .map((s) => parseTraitToken(s))
      .filter(Boolean)
      .map((t) => ({ name: t.name, count: t.breakpoint }))
      .sort((a, b) => b.count - a.count);

    // Build readable Chinese name from cluster.name tokens
    const nameParts = [];
    if (Array.isArray(d.name)) {
      for (const tok of d.name.slice(0, 2)) {
        if (tok.type === 'trait') {
          const tMeta = traitNameByApi.get(String(tok.name || '').toLowerCase());
          if (tMeta) nameParts.push(tMeta.name);
        } else if (tok.type === 'unit') {
          const uMeta = champByLowerId.get(String(tok.name || '').toLowerCase());
          if (uMeta) nameParts.push(uMeta.name);
        }
      }
    }
    const compName =
      nameParts.join(' ') ||
      parsedTraits.slice(0, 2).map((t) => t.name).join(' ') ||
      `阵容 ${d.Cluster}`;

    // Extract top builds in this cluster (one best build per unit)
    const bestByUnit = new Map();
    for (const b of d.builds || []) {
      const champ = champByLowerId.get(String(b.unit || '').toLowerCase());
      if (!champ || !Array.isArray(b.buildName) || b.buildName.length === 0) continue;
      const items = b.buildName
        .map((api) => itemNameByApi.get(String(api).toLowerCase()))
        .filter(Boolean)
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

    const buildUnitOrder = builds.map((b) => champByLowerId.get(b.unitId.toLowerCase())).filter(Boolean);
    const allUnits = unitIds.map((id) => champByLowerId.get(id.toLowerCase())).filter(Boolean);
    const prioritised = [
      ...buildUnitOrder,
      ...allUnits.filter((u) => !buildUnitOrder.some((b) => b.id === u.id)).sort((a, b) => b.cost - a.cost),
    ];

    const coreCarryIds = prioritised
      .filter((u) => !isTankRole(u))
      .slice(0, 2)
      .map((u) => u.id);
    const coreTankIds = prioritised
      .filter((u) => isTankRole(u))
      .slice(0, 2)
      .map((u) => u.id);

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
      coreCarryIds,
      coreTankIds,
      builds,
    });
  }

  compRankings.sort((a, b) => a.smoothedAvg - b.smoothedAvg);

  return {
    updatedAt: new Date().toISOString(),
    season,
    patch: version,
    source: 'MetaTFT (钻石+大师+宗师+王者)',
    totalSampleGames,
    lookups: {
      traitApiToMeta,
      itemApiToName,
    },
    traitStats,
    unitStats,
    compRankings: compRankings.slice(0, 36),
  };
}

async function main() {
  console.log('Fetching official TFT S19 data & MetaTFT rankings...');
  const warnCatch = (label) => (err) => {
    console.warn(`Fetch failed [${label}]:`, err?.message || err);
    return null;
  };
  const [chessRes, raceRes, jobRes, equipRes, metaRes, compsDataRes, compsStatsRes, traitStatsRes, unitStatsRes] =
    await Promise.all([
      fetchJson('https://game.gtimg.cn/images/lol/act/img/tft/js/chess.js'),
      fetchJson('https://game.gtimg.cn/images/lol/act/img/tft/js/race.js'),
      fetchJson('https://game.gtimg.cn/images/lol/act/img/tft/js/job.js'),
      fetchJson('https://game.gtimg.cn/images/lol/act/img/tft/js/equip.js'),
      fetchJson('https://data.metatft.com/lookups/TFTSet19_latest_zh_cn.json').catch(warnCatch('lookup')),
      fetchJson('https://api-hc.metatft.com/tft-comps-api/comps_data').catch(warnCatch('comps_data')),
      fetchJson('https://api-hc.metatft.com/tft-comps-api/comps_stats').catch(warnCatch('comps_stats')),
      fetchJson(
        'https://api-hc.metatft.com/tft-stat-api/traits?queue=1100&patch=current&days=2&rank=CHALLENGER,DIAMOND,GRANDMASTER,MASTER&permit_filter_adjustment=true'
      ).catch(warnCatch('traits')),
      fetchJson(
        'https://api-hc.metatft.com/tft-stat-api/units?queue=1100&patch=current&days=2&rank=CHALLENGER,DIAMOND,GRANDMASTER,MASTER&permit_filter_adjustment=true'
      ).catch(warnCatch('units')),
    ]);

  const metaByApi = new Map();
  const metaByName = new Map();
  if (metaRes?.units) {
    for (const u of metaRes.units) {
      if (u.apiName) metaByApi.set(u.apiName.toLowerCase(), u);
      if (u.name) metaByName.set(u.name, u);
    }
  }

  const traits = [];
  const traitSet = new Set();

  for (const r of raceRes.data || []) {
    if (!r.name || traitSet.has(r.name)) continue;
    traitSet.add(r.name);
    const breakpoints = Object.keys(r.level || {})
      .map(Number)
      .filter((n) => n > 0)
      .sort((a, b) => a - b);
    const descParts = breakpoints
      .map((bp) => cleanHtml(r.level[String(bp)]))
      .filter(Boolean);
    traits.push({
      id: r.raceId,
      name: r.name,
      type: 'origin',
      breakpoints,
      isUnique: isUniqueTrait(r),
      iconUrl: r.imagePath,
      desc: descParts.join('\n') || cleanHtml(r.introduce),
    });
  }

  for (const j of jobRes.data || []) {
    if (!j.name || traitSet.has(j.name)) continue;
    traitSet.add(j.name);
    const breakpoints = Object.keys(j.level || {})
      .map(Number)
      .filter((n) => n > 0)
      .sort((a, b) => a - b);
    const descParts = breakpoints
      .map((bp) => cleanHtml(j.level[String(bp)]))
      .filter(Boolean);
    traits.push({
      id: j.jobId,
      name: j.name,
      type: 'class',
      breakpoints,
      isUnique: isUniqueTrait(j),
      iconUrl: j.imagePath,
      desc: descParts.join('\n') || cleanHtml(j.introduce),
    });
  }

  const champions = (chessRes.data || [])
    .filter((c) => {
      const price = Number(c.price);
      return price >= 1 && price <= 7;
    })
    .map((c) => {
      const cost = Number(c.price);
      const id = c.hero_EN_name || c.chessId;
      const meta = metaByApi.get(String(id).toLowerCase()) || metaByName.get(c.displayName);
      const rawTraits = [...splitNames(c.races), ...splitNames(c.jobs)];
      const uniqueTraits = Array.from(new Set(rawTraits)).filter((t) => traitSet.has(t));
      const role = c.chessRole || '未知';
      const attackRange = Number(c.attackRange) || 1;
      const isFrontline =
        attackRange <= 2 ||
        role.includes('坦克') ||
        role.includes('战士') ||
        role.includes('刺客');

      return {
        id,
        chessId: String(c.chessId),
        name: c.displayName,
        enName: meta?.en_name || id,
        cost,
        traits: uniqueTraits,
        role,
        isFrontline,
        attackRange,
        hp: Number(c.life) || 0,
        attack: Number(c.attack) || 0,
        armor: Number(c.armor) || 0,
        mr: Number(c.spellBlock) || 0,
        mana: Number(c.magic) || 0,
        startMana: Number(c.startMagic) || 0,
        attackSpeed: Number(c.attackSpeed) || 0.7,
        skillName: c.skillName || '',
        skillDesc: cleanHtml(c.skillIntroduce || c.skillDetail),
        avatarUrl: `https://game.gtimg.cn/images/lol/act/img/tft/champions/${c.name}`,
        skillIconUrl: c.skillImage || '',
        recommendedItems: Array.isArray(meta?.recommendedItems) ? meta.recommendedItems : [],
      };
    })
    .sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'zh-CN'));

  const items = [];
  const seenItemNames = new Set();
  for (const e of equipRes.data || []) {
    if (!e.name || seenItemNames.has(e.name)) continue;
    const isCore = CORE_ITEM_NAMES.some((n) => e.name === n || e.name.includes(n));
    if (!isCore) continue;
    // Skip radiant/shadow/special variants when matching by substring
    if (
      e.name.includes('光明') ||
      e.name.includes('辅助') ||
      e.name.includes('神器') ||
      e.name.includes('纹章') ||
      e.name.includes('之冕') ||
      e.name.includes('实验')
    ) {
      continue;
    }
    seenItemNames.add(e.name);
    items.push({
      id: String(e.equipId),
      name: e.name,
      iconUrl: e.imagePath,
      desc: cleanHtml(e.effect || ''),
    });
  }

  // Ensure canonical order / alias check
  const output = {
    version: chessRes.version || '16.24',
    season: chessRes.season || '2026.S19',
    updatedAt: chessRes.time || new Date().toISOString(),
    champions,
    traits,
    items,
  };

  await mkdir(dirname(OUT_PATH), { recursive: true });
  await writeFile(OUT_PATH, JSON.stringify(output, null, 2), 'utf8');

  if (metaRes && compsDataRes && compsStatsRes && traitStatsRes && unitStatsRes) {
    const metaSnapshot = buildMetaStatsSnapshot({
      version: output.version,
      season: output.season,
      champions,
      metaRes,
      compsDataRes,
      compsStatsRes,
      traitStatsRes,
      unitStatsRes,
    });
    await writeFile(META_OUT_PATH, JSON.stringify(metaSnapshot, null, 2), 'utf8');
    console.log(
      `Synced MetaTFT rankings -> ${metaSnapshot.compRankings.length} comps, ${metaSnapshot.traitStats.length} traits, ${metaSnapshot.unitStats.length} units.`
    );
  } else {
    console.warn('WARNING: Skipped s19MetaStats.json generation because one or more MetaTFT endpoints failed.');
  }

  const nonUniqueCount = traits.filter((t) => !t.isUnique).length;
  const uniqueCount = traits.filter((t) => t.isUnique).length;
  console.log(
    `Synced TFT ${output.season} (${output.version}) -> ${champions.length} champions, ${traits.length} traits (${nonUniqueCount} non-unique / ${uniqueCount} unique), ${items.length} core items.`
  );
  if (champions.length !== 94) {
    console.warn(`WARNING: Expected 94 champions, got ${champions.length}`);
  }
  if (nonUniqueCount !== 28 || uniqueCount !== 21) {
    console.warn(`WARNING: Expected 28 non-unique / 21 unique traits, got ${nonUniqueCount} / ${uniqueCount}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
