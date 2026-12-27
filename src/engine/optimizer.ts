import {
  BARON,
  CHAMPIONS,
  CHAMPION_BY_ID,
  SMEECH,
  SONA,
  TRAITS,
} from '../data/dataset';
import { DEFAULT_META_STATS, buildMetaStrengthIndex } from '../data/metaStatsService';
import { UNLOCK_CONDITIONS } from '../data/s19Meta';
import { autoPositionBoard } from './boardLayout';
import {
  COLLAB_TRAIT_NAME,
  JAZZ_TRAIT_NAME,
  SONA_PRODUCER_BANDS,
  evaluateBoard,
  isAkaliVariant,
} from './traits';
import {
  getChampionDmgPref,
  getChampionDmgType,
  isMeleeCarryChampion,
  isTankChampion,
  type DamagePref,
} from './damageUtils';
import type {
  BenchKeepItem,
  BoardDiff,
  BoardEvaluation,
  Champion,
  CollabDiagnosis,
  CompCoreSummary,
  EmblemMap,
  FlexAlternativeGroup,
  MatchPlan,
  MetaStatsSnapshot,
  OptimizerOptions,
  RollAdvice,
  StageKey,
  StagePlan,
  StageVariant,
} from './types';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStrings(arr: string[]): number {
  let h = 2166136261;
  for (const s of [...arr].sort()) {
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
  }
  return h >>> 0;
}

function isRestrictedUnlock(champ: Champion): boolean {
  const diff = UNLOCK_CONDITIONS[champ.name]?.difficulty;
  return diff === 'hard' || diff === 'medium';
}

function buildCoreSummary(
  units: Champion[],
  evaluation: BoardEvaluation,
  pinnedCarrySet?: ReadonlySet<string>,
  pinnedTankSet?: ReadonlySet<string>,
  damageFocusPref?: DamagePref
): CompCoreSummary {
  const sorted = [...units].sort((a, b) => b.cost - a.cost || b.hp - a.hp);
  const allTanks = sorted.filter((u) => isTankChampion(u) && u.id !== SONA.id && u.id !== SMEECH.id);
  const allCarries = sorted.filter((u) => !isTankChampion(u));

  const pickTwo = (list: Champion[], pinned?: ReadonlySet<string>) => {
    if (!pinned || pinned.size === 0) return list.slice(0, 2);
    const first = list.filter((u) => pinned.has(u.id));
    const rest = list.filter((u) => !pinned.has(u.id));
    return [...first, ...rest].slice(0, 2);
  };

  // 核心双坦：优先用户锁定 -> 否则最高费 2 名坦克
  const coreTanks = pickTwo(allTanks, pinnedTankSet);
  // 核心双C：优先用户锁定 -> 双7费核心 -> 与全局输出路线一致且远离近战战士 -> 高费
  const coreCarryRank = (u: Champion): number => {
    let s = u.cost * 10 + Math.min(9, u.hp * 0.001);
    if (u.id === SONA.id || u.id === SMEECH.id) {
      s += 25;
    } else if (isMeleeCarryChampion(u)) {
      s -= 26;
    }
    const pref = getChampionDmgPref(u);
    if (damageFocusPref && pref) s += pref === damageFocusPref ? 8 : -6;
    return s;
  };
  const coreCarryCandidates = [...allCarries].sort((a, b) => {
    const aPin = pinnedCarrySet?.has(a.id) ? 1 : 0;
    const bPin = pinnedCarrySet?.has(b.id) ? 1 : 0;
    if (bPin !== aPin) return bPin - aPin;
    return coreCarryRank(b) - coreCarryRank(a);
  });
  const coreCarries = coreCarryCandidates.slice(0, 2);

  const core4TraitSet = new Set<string>();
  for (const u of [...coreCarries, ...coreTanks]) {
    for (const t of u.traits) core4TraitSet.add(t);
  }
  const coreBuffedTraits = evaluation.traits
    .filter((t) => t.active && !t.isUnique && core4TraitSet.has(t.name))
    .map((t) => t.name);

  const tanks = sorted.filter((u) => u.cost >= 4 && isTankChampion(u)).map((u) => u.name);
  const carries = sorted
    .filter((u) => u.cost >= 4 && !isTankChampion(u))
    .map((u) => u.name);

  let apCount = 0;
  let adCount = 0;
  // 伤害路线只看 4/5 费主C（7费娑娜/史密奇是固定双核，不应把全局路线强行判成混伤）
  for (const u of sorted) {
    if (u.cost >= 4 && u.cost <= 5 && !isTankChampion(u)) {
      const dt = getChampionDmgType(u);
      if (dt === 1) apCount++;
      else if (dt === 2) adCount++;
    }
  }

  let damageFocus: CompCoreSummary['damageFocus'] = '双核混伤';
  if (damageFocusPref === 'ap') damageFocus = 'AP法系';
  else if (damageFocusPref === 'ad') damageFocus = 'AD物理';
  else if (apCount > 0 && adCount === 0) damageFocus = 'AP法系';
  else if (adCount > 0 && apCount === 0) damageFocus = 'AD物理';

  return {
    tanks,
    carries,
    coreCarries,
    coreTanks,
    coreBuffedTraits,
    damageFocus,
    fourCostCount: units.filter((u) => u.cost === 4).length,
    fiveCostCount: units.filter((u) => u.cost === 5).length,
  };
}

function isAnyUnlock(champ: Champion): boolean {
  return Boolean(UNLOCK_CONDITIONS[champ.name]);
}

function canAppearAtLevel(champ: Champion, level: number): boolean {
  const cond = UNLOCK_CONDITIONS[champ.name];
  if (!cond) return true;
  return cond.minLevel <= level;
}

function computeDiff(prev: Champion[], next: Champion[]): BoardDiff {
  const prevSet = new Set(prev.map((c) => c.id));
  const nextSet = new Set(next.map((c) => c.id));
  return {
    added: next.filter((c) => !prevSet.has(c.id)),
    removed: prev.filter((c) => !nextSet.has(c.id)),
    kept: next.filter((c) => prevSet.has(c.id)),
  };
}

/**
 * 非线性单卡战力曲线：将 4 费视为半高费核心战力，缩小与 5 费差距，均衡单卡强度与羁绊联动
 */
function unitCombatPower(cost: number): number {
  switch (cost) {
    case 1:
      return 8;
    case 2:
      return 18;
    case 3:
      return 34;
    case 4:
      return 68;
    case 5:
      return 84;
    case 7:
      return 135;
    default:
      return cost * 16;
  }
}

function sumCombatPower(units: Champion[]): number {
  let s = 0;
  for (let i = 0; i < units.length; i++) {
    s += unitCombatPower(units[i].cost);
  }
  return s;
}

function lowCostPenalty(units: Champion[], penalty1: number, penalty2: number): number {
  let p = 0;
  for (let i = 0; i < units.length; i++) {
    const c = units[i].cost;
    if (c === 1) p += penalty1;
    else if (c === 2) p += penalty2;
  }
  return p;
}

// ==================== 极速整数索引评估器（避免局部搜索中的对象/Map分配） ====================

interface FastTraitMeta {
  index: number;
  name: string;
  isUnique: boolean;
  breakpoints: number[];
  bpMetaBonus: number[];
  emblemBase: number;
}

interface FastContext {
  traits: FastTraitMeta[];
  collabTraitIdx: number;
  jazzTraitIdx: number;
  champTraitIndices: Map<string, number[]>;
  champIsAkali: Map<string, boolean>;
  champIsCollab: Map<string, boolean>;
  champIsAnyUnlock: Map<string, boolean>;
  champHasMosher: Map<string, boolean>;
  champIsTank: Map<string, boolean>;
  champIsMeleeCarry: Map<string, boolean>;
  champDmgType: Map<string, 0 | 1 | 2>;
  champDmgPref: Map<string, DamagePref | null>;
  champMetaBonus: Map<string, number>;
  damagePref: DamagePref;
  pinnedCarrySet: ReadonlySet<string>;
  pinnedTankSet: ReadonlySet<string>;
  counts: Int16Array;
  activeNonUniqueFlags: Uint8Array;
  coreTraitFlags: Uint8Array;
  core4TraitFlags: Uint8Array;
}

interface FastMetrics {
  activeNonUniqueCount: number;
  activeUniqueCount: number;
  orphanCount: number;
  multiLinkCount: number;
  collabCount: number;
  collabBreakpoint: number;
  jazzBreakpoint: number;
  jazzBonusPct: number;
  frontlineCount: number;
  backlineCount: number;
  totalCost: number;
  oneCostCount: number;
  twoCostCount: number;
  fourCostCount: number;
  fiveCostCount: number;
  highCostTankCount: number;
  highCostApCarryCount: number;
  highCostAdCarryCount: number;
  highCostUnpinnedMeleeCarryCount: number;
  apDealerPower: number;
  adDealerPower: number;
  coreSupportCount: number;
  core4ActiveTraitLinks: number;
  core4SupportUnits: number;
  metaScore: number;
}

function createFastContext(
  collabIdSet: ReadonlySet<string>,
  emblems: EmblemMap,
  options?: {
    useMetaStrength?: boolean;
    metaStats?: MetaStatsSnapshot;
    pinnedCarrySet?: ReadonlySet<string>;
    pinnedTankSet?: ReadonlySet<string>;
    damagePref?: DamagePref;
  }
): FastContext {
  const useMeta = options?.useMetaStrength ?? true;
  const metaIndex =
    useMeta && options?.metaStats ? buildMetaStrengthIndex(options.metaStats) : null;

  const scaleUnitBonus = (score: number | undefined): number => {
    if (!metaIndex || score === undefined) return 0;
    return Math.max(-8, Math.min(12, score * 0.25));
  };
  const scaleTraitBonus = (score: number | undefined): number => {
    if (!metaIndex || score === undefined) return 0;
    return Math.max(-6, Math.min(12, score * 0.16));
  };

  const traitIdxByName = new Map<string, number>();
  const traits: FastTraitMeta[] = TRAITS.map((t, index) => {
    traitIdxByName.set(t.name, index);
    return {
      index,
      name: t.name,
      isUnique: t.isUnique,
      breakpoints: t.breakpoints,
      bpMetaBonus: t.breakpoints.map((bp) =>
        scaleTraitBonus(metaIndex?.traitBpScoreMap.get(`${t.name}:${bp}`))
      ),
      emblemBase: t.name !== COLLAB_TRAIT_NAME ? emblems[t.name] || 0 : 0,
    };
  });

  const collabTraitIdx = traitIdxByName.get(COLLAB_TRAIT_NAME) ?? -1;
  const jazzTraitIdx = traitIdxByName.get(JAZZ_TRAIT_NAME) ?? -1;

  const champTraitIndices = new Map<string, number[]>();
  const champIsAkali = new Map<string, boolean>();
  const champIsCollab = new Map<string, boolean>();
  const champIsAnyUnlock = new Map<string, boolean>();
  const champHasMosher = new Map<string, boolean>();
  const champIsTank = new Map<string, boolean>();
  const champIsMeleeCarry = new Map<string, boolean>();
  const champDmgType = new Map<string, 0 | 1 | 2>();
  const champDmgPref = new Map<string, DamagePref | null>();
  const champMetaBonus = new Map<string, number>();

  for (const c of CHAMPIONS) {
    const idxs: number[] = [];
    for (const tName of c.traits) {
      const idx = traitIdxByName.get(tName);
      if (idx !== undefined && !idxs.includes(idx)) idxs.push(idx);
    }
    const isCollab = c.id === SONA.id || collabIdSet.has(c.id);
    if (isCollab && collabTraitIdx >= 0 && !idxs.includes(collabTraitIdx)) {
      idxs.push(collabTraitIdx);
    }
    champTraitIndices.set(c.id, idxs);
    champIsAkali.set(c.id, isAkaliVariant(c));
    champIsCollab.set(c.id, isCollab);
    champIsAnyUnlock.set(c.id, isAnyUnlock(c));
    champHasMosher.set(c.id, c.traits.includes('舞者'));
    champIsTank.set(c.id, isTankChampion(c));
    champIsMeleeCarry.set(c.id, isMeleeCarryChampion(c));
    champDmgType.set(c.id, getChampionDmgType(c));
    champDmgPref.set(c.id, getChampionDmgPref(c));
    champMetaBonus.set(c.id, scaleUnitBonus(metaIndex?.unitScoreMap.get(c.id)));
  }

  return {
    traits,
    collabTraitIdx,
    jazzTraitIdx,
    champTraitIndices,
    champIsAkali,
    champIsCollab,
    champIsAnyUnlock,
    champHasMosher,
    champIsTank,
    champIsMeleeCarry,
    champDmgType,
    champDmgPref,
    champMetaBonus,
    damagePref: options?.damagePref || 'ap',
    pinnedCarrySet: options?.pinnedCarrySet || new Set<string>(),
    pinnedTankSet: options?.pinnedTankSet || new Set<string>(),
    counts: new Int16Array(traits.length),
    activeNonUniqueFlags: new Uint8Array(traits.length),
    coreTraitFlags: new Uint8Array(traits.length),
    core4TraitFlags: new Uint8Array(traits.length),
  };
}

function fastEval(ctx: FastContext, board: Champion[]): FastMetrics {
  const counts = ctx.counts;
  const activeFlags = ctx.activeNonUniqueFlags;
  const coreFlags = ctx.coreTraitFlags;
  const core4Flags = ctx.core4TraitFlags;
  const traits = ctx.traits;
  for (let i = 0; i < traits.length; i++) {
    counts[i] = traits[i].emblemBase;
    activeFlags[i] = 0;
    coreFlags[i] = 0;
    core4Flags[i] = 0;
  }

  let frontlineCount = 0;
  let backlineCount = 0;
  let totalCost = 0;
  let oneCostCount = 0;
  let twoCostCount = 0;
  let fourCostCount = 0;
  let fiveCostCount = 0;
  let sevenCostCount = 0;
  let highCostTankCount = 0;
  let highCostApCarryCount = 0;
  let highCostAdCarryCount = 0;
  let highCostUnpinnedMeleeCarryCount = 0;
  let apDealerPower = 0;
  let adDealerPower = 0;
  let metaScore = 0;

  // 零分配追踪前 2 坦 + 前 2 C（核心 4 卡）
  let tank1Idx = -1;
  let tank1Score = -1;
  let tank2Idx = -1;
  let tank2Score = -1;
  let carry1Idx = -1;
  let carry1Score = -1;
  let carry2Idx = -1;
  let carry2Score = -1;

  for (let i = 0; i < board.length; i++) {
    const u = board[i];
    if (u.isFrontline) frontlineCount++;
    else backlineCount++;
    totalCost += u.cost;
    if (u.cost === 1) oneCostCount++;
    else if (u.cost === 2) twoCostCount++;
    else if (u.cost === 4) fourCostCount++;
    else if (u.cost === 5) fiveCostCount++;
    else if (u.cost >= 7) sevenCostCount++;

    metaScore += ctx.champMetaBonus.get(u.id) || 0;

    const isTank = ctx.champIsTank.get(u.id) || false;
    const isPinnedCarry = ctx.pinnedCarrySet.has(u.id);
    const isMeleeCarry = ctx.champIsMeleeCarry.get(u.id) || false;
    if (isMeleeCarry && !isPinnedCarry && u.cost >= 4 && u.cost <= 5) {
      // 合奏池内的近战战士仍可使用，但非合奏近战战士作为主C的推荐权重显著降低
      highCostUnpinnedMeleeCarryCount += ctx.champIsCollab.get(u.id) ? 0.3 : 1;
    }
    if (!isTank && u.cost < 7) {
      const dealerPower = unitCombatPower(u.cost);
      const dt = ctx.champDmgType.get(u.id) || 0;
      if (dt === 1) apDealerPower += dealerPower;
      else if (dt === 2) adDealerPower += dealerPower;
    }
    if (isTank) {
      const rank = (ctx.pinnedTankSet.has(u.id) ? 100 : 0) + u.cost * 10 + u.hp * 0.001;
      if (rank > tank1Score) {
        tank2Idx = tank1Idx;
        tank2Score = tank1Score;
        tank1Idx = i;
        tank1Score = rank;
      } else if (rank > tank2Score) {
        tank2Idx = i;
        tank2Score = rank;
      }
    } else {
      const dmgPref = ctx.champDmgPref.get(u.id);
      const rank =
        (isPinnedCarry ? 100 : 0) +
        (u.id === SONA.id || u.id === SMEECH.id ? 25 : 0) +
        u.cost * 10 +
        (dmgPref ? (dmgPref === ctx.damagePref ? 8 : -4) : 0) -
        (isMeleeCarry && !isPinnedCarry ? 7 : 0);
      if (rank > carry1Score) {
        carry2Idx = carry1Idx;
        carry2Score = carry1Score;
        carry1Idx = i;
        carry1Score = rank;
      } else if (rank > carry2Score) {
        carry2Idx = i;
        carry2Score = rank;
      }
    }

    if (u.cost === 4 || u.cost === 5) {
      if (isTank) highCostTankCount++;
      else {
        const dt = ctx.champDmgType.get(u.id) || 0;
        if (dt === 1) highCostApCarryCount++;
        else if (dt === 2) highCostAdCarryCount++;
      }
    }

    const idxs = ctx.champTraitIndices.get(u.id)!;
    for (let j = 0; j < idxs.length; j++) {
      counts[idxs[j]]++;
    }
  }

  let activeNonUniqueCount = 0;
  let activeUniqueCount = 0;
  let collabCount = 0;
  let collabBreakpoint = 0;
  let jazzBreakpoint = 0;

  for (let i = 0; i < traits.length; i++) {
    const c = counts[i];
    if (c === 0) continue;
    const bps = traits[i].breakpoints;
    let bp = 0;
    let bpIdx = -1;
    for (let j = 0; j < bps.length; j++) {
      if (c >= bps[j]) {
        bp = bps[j];
        bpIdx = j;
      } else break;
    }
    if (i === ctx.collabTraitIdx) {
      collabCount = c;
      collabBreakpoint = bp;
    } else if (i === ctx.jazzTraitIdx) {
      jazzBreakpoint = bp;
    }
    if (bp > 0) {
      if (traits[i].isUnique) activeUniqueCount++;
      else {
        activeNonUniqueCount++;
        activeFlags[i] = 1;
        metaScore += traits[i].bpMetaBonus[bpIdx] || 0;
      }
    }
  }

  // 标记核心 4 卡身上的已激活非单人羁绊
  let core4ActiveTraitLinks = 0;
  const markCore4 = (idx: number) => {
    if (idx < 0) return;
    const tIdxs = ctx.champTraitIndices.get(board[idx].id)!;
    for (let j = 0; j < tIdxs.length; j++) {
      const ti = tIdxs[j];
      if (activeFlags[ti] === 1) {
        core4Flags[ti] = 1;
        core4ActiveTraitLinks++;
      }
    }
  };
  markCore4(tank1Idx);
  markCore4(tank2Idx);
  markCore4(carry1Idx);
  markCore4(carry2Idx);

  const coreThreshold = fourCostCount + fiveCostCount + sevenCostCount > 0 ? 4 : 3;
  for (let i = 0; i < board.length; i++) {
    const u = board[i];
    if (u.cost < coreThreshold) continue;
    const idxs = ctx.champTraitIndices.get(u.id)!;
    for (let j = 0; j < idxs.length; j++) {
      if (activeFlags[idxs[j]] === 1) coreFlags[idxs[j]] = 1;
    }
  }

  let orphanCount = 0;
  let multiLinkCount = 0;
  let coreSupportCount = 0;
  let core4SupportUnits = 0;
  for (let i = 0; i < board.length; i++) {
    const u = board[i];
    const isCore4 = i === tank1Idx || i === tank2Idx || i === carry1Idx || i === carry2Idx;
    const idxs = ctx.champTraitIndices.get(u.id)!;
    let links = 0;
    let supportsCore = false;
    let supportsCore4 = false;
    for (let j = 0; j < idxs.length; j++) {
      const tIdx = idxs[j];
      if (activeFlags[tIdx] === 1) {
        links++;
        if (coreFlags[tIdx] === 1) supportsCore = true;
        if (core4Flags[tIdx] === 1) supportsCore4 = true;
      }
    }
    if (!isCore4 && supportsCore4) core4SupportUnits++;
    if (u.id === SMEECH.id || u.id === SONA.id) continue;
    if (links === 0) orphanCount++;
    else if (links >= 2) multiLinkCount++;
    if (u.cost < coreThreshold && supportsCore) coreSupportCount++;
  }

  const jazzPerTrait =
    jazzBreakpoint >= 4 ? 2.25 : jazzBreakpoint >= 3 ? 1.5 : jazzBreakpoint >= 2 ? 1 : 0;

  return {
    activeNonUniqueCount,
    activeUniqueCount,
    orphanCount,
    multiLinkCount,
    collabCount,
    collabBreakpoint,
    jazzBreakpoint,
    jazzBonusPct: jazzPerTrait * activeNonUniqueCount,
    frontlineCount,
    backlineCount,
    totalCost,
    oneCostCount,
    twoCostCount,
    fourCostCount,
    fiveCostCount,
    highCostTankCount,
    highCostApCarryCount,
    highCostAdCarryCount,
    highCostUnpinnedMeleeCarryCount,
    apDealerPower,
    adDealerPower,
    coreSupportCount,
    core4ActiveTraitLinks,
    core4SupportUnits,
    metaScore,
  };
}

interface CompStructureConfig {
  idealHighMin: number;
  maxHighCost: number;
  maxFiveCost: number;
  targetHighCarryMin: number;
  targetHighCarryMax: number;
  preferSameDmg: boolean;
  dmgPref?: 'ap' | 'ad' | null;
  rewardCoreSupport: number;
}

function focusPowerBonus(m: FastMetrics, damagePref: DamagePref, weight = 1): number {
  const same = damagePref === 'ap' ? m.apDealerPower : m.adDealerPower;
  const other = damagePref === 'ap' ? m.adDealerPower : m.apDealerPower;
  const diff = (same - other) * weight;
  // 只作为同费/近似质量下的取向修正，避免为了凑同系而盲目堆高费破坏阶段连贯性
  const cap = 24 * weight;
  return Math.max(-cap, Math.min(cap, diff));
}

function compStructureScore(m: FastMetrics, cfg: CompStructureConfig): number {
  let s = 0;

  // 0) 降低以永恩为首的近战战士被自动推荐为主C（玩家主动锁定则豁免）
  if (m.highCostUnpinnedMeleeCarryCount > 0) {
    s -= m.highCostUnpinnedMeleeCarryCount * 90;
  }

  // 1) 高费主坦（1~2个甜点区）
  if (m.highCostTankCount === 0) s -= 42;
  else if (m.highCostTankCount === 1) s += 44;
  else if (m.highCostTankCount === 2) s += 58;
  else s += 58 - (m.highCostTankCount - 2) * 38;

  // 2) 高费主C（排除7费）
  const carries = m.highCostApCarryCount + m.highCostAdCarryCount;
  if (carries < cfg.targetHighCarryMin) {
    s -= (cfg.targetHighCarryMin - carries) * 42;
  } else if (carries <= cfg.targetHighCarryMax) {
    s += 40 + (carries - cfg.targetHighCarryMin) * 18;
  } else {
    s += 40 + (cfg.targetHighCarryMax - cfg.targetHighCarryMin) * 18 - (carries - cfg.targetHighCarryMax) * 40;
  }

  // 3) 同输出类别对齐（AP/AD 集中装备）
  if (cfg.preferSameDmg) {
    if (m.highCostApCarryCount > 0 && m.highCostAdCarryCount > 0) s -= 52;
    else if (m.highCostApCarryCount === 2 || m.highCostAdCarryCount === 2) s += 26;
    if (cfg.dmgPref === 'ap') {
      s += m.highCostApCarryCount * 28 - m.highCostAdCarryCount * 38;
    } else if (cfg.dmgPref === 'ad') {
      s += m.highCostAdCarryCount * 28 - m.highCostApCarryCount * 38;
    }
  }

  // 4) 4+5 费总人数预算（避免全员高费难以追2星）
  const hc = m.fourCostCount + m.fiveCostCount;
  if (hc < cfg.idealHighMin) {
    s -= (cfg.idealHighMin - hc) * 28;
  } else if (hc <= cfg.maxHighCost) {
    s += (hc - cfg.idealHighMin) * 14;
  } else {
    s += (cfg.maxHighCost - cfg.idealHighMin) * 14 - (hc - cfg.maxHighCost) * 60;
  }

  // 5) 5费数量上限
  if (m.fiveCostCount > cfg.maxFiveCost) {
    s -= (m.fiveCostCount - cfg.maxFiveCost) * 42;
  }

  // 6) 低/中费挂件围绕主C主坦凑羁绊奖励
  s += m.coreSupportCount * cfg.rewardCoreSupport;

  return s;
}

function fastCanCoexist(
  ctx: FastContext,
  board: Champion[],
  candidate: Champion,
  skipIdxA = -1,
  skipIdxB = -1
): boolean {
  const candAkali = ctx.champIsAkali.get(candidate.id) || false;
  for (let i = 0; i < board.length; i++) {
    if (i === skipIdxA || i === skipIdxB) continue;
    const u = board[i];
    if (u.id === candidate.id) return false;
    if (candAkali && ctx.champIsAkali.get(u.id)) return false;
  }
  return true;
}

/**
 * 诊断当前对局的合奏池分布情况
 */
export function analyzeCollabPool(collabIds: string[]): CollabDiagnosis {
  const uniqueIds = Array.from(new Set(collabIds));
  const champs = uniqueIds
    .map((id) => CHAMPION_BY_ID.get(id))
    .filter((c): c is Champion => c !== undefined && c.id !== SONA.id);

  const costDistribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let frontlineCount = 0;
  let backlineCount = 0;
  const traitCounts = new Map<string, number>();
  const unlockableInPool: CollabDiagnosis['unlockableInPool'] = [];

  for (const c of champs) {
    costDistribution[c.cost] = (costDistribution[c.cost] || 0) + 1;
    if (c.isFrontline) frontlineCount++;
    else backlineCount++;
    for (const t of c.traits) {
      traitCounts.set(t, (traitCounts.get(t) || 0) + 1);
    }
    const cond = UNLOCK_CONDITIONS[c.name];
    if (cond) {
      unlockableInPool.push({ champion: c, condition: cond });
    }
  }

  const lowCostCount = (costDistribution[1] || 0) + (costDistribution[2] || 0);
  const midCostCount = costDistribution[3] || 0;
  const highCostCount = (costDistribution[4] || 0) + (costDistribution[5] || 0);

  const lowMid = lowCostCount + midCostCount;
  const earliestCollab3 =
    lowCostCount >= 3
      ? '2阶段（4-5人口）'
      : lowMid >= 3
      ? '3阶段（6人口）'
      : '3-4阶段（7-8人口）';

  const canHitCollab5Early = lowMid >= 5;

  const sharedTraits = Array.from(traitCounts.entries())
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count }));

  let paceRating: CollabDiagnosis['paceRating'] = 'standard';
  let paceLabel = '标准运营节奏';
  let summary = '低中高费分布均衡，适合2阶段稳血、3阶段稳定3合奏叠灵光，满20灵光后立即丢低费转高费九五。';

  if (lowCostCount >= 3) {
    paceRating = 'smooth';
    paceLabel = '天胡顺滑局';
    summary = '低费合奏充足！2-3阶段速开3合奏叠满20灵光，满后即可果断卸下低费合奏转高费前排和主C冲9/10。';
  } else if (highCostCount >= 4 || lowMid <= 2) {
    paceRating = 'greedy';
    paceLabel = '高费考验局';
    summary = '合奏偏高费，前期不要强行硬上合奏！先用强势2星打工保血量，等7-8级补齐3合奏集中叠满20灵光。';
  }

  const tips: string[] = [];
  if (frontlineCount <= 1) {
    tips.push('合奏池偏后排输出，前中期务必外挂优质双前排（护卫/主宰/主唱）。');
  } else if (backlineCount <= 1) {
    tips.push('合奏池偏前排肉盾，灵光叠加很稳！后排需补强力法系打工仔消化琴女启动装。');
  }
  if (sharedTraits.length > 0) {
    tips.push(
      `天然重叠羁绊：${sharedTraits.map((s) => `${s.name}(${s.count})`).join('、')}，围绕这些羁绊拼阵容过渡最平滑。`
    );
  }
  if (unlockableInPool.length > 0) {
    tips.push(
      `注意：本局合奏池包含解锁弈子【${unlockableInPool.map((u) => u.champion.name).join('、')}】，请留意对应解锁条件。`
    );
  }

  return {
    selectedCount: champs.length,
    costDistribution,
    lowCostCount,
    midCostCount,
    highCostCount,
    frontlineCount,
    backlineCount,
    earliestCollab3,
    canHitCollab5Early,
    sharedTraits,
    unlockableInPool,
    paceRating,
    paceLabel,
    summary,
    tips,
  };
}

// ==================== 留牌 / 备选 / 主动 D 牌建议生成器 ====================

function buildKeepOnBench(params: {
  stageKey: StageKey;
  level: number;
  boardUnits: Champion[];
  evaluation?: BoardEvaluation;
  collabIdSet: ReadonlySet<string>;
  pool: Champion[];
  nextStageUnits?: Champion[];
  lv9UnlockFastUnits: Champion[];
  lv9SmeechUnits: Champion[];
  inspirationDone: boolean;
  damagePref?: DamagePref;
  pivotCarry?: Champion | null;
}): BenchKeepItem[] {
  const {
    stageKey,
    level,
    boardUnits,
    evaluation,
    collabIdSet,
    pool,
    nextStageUnits = [],
    lv9UnlockFastUnits,
    lv9SmeechUnits,
    inspirationDone,
    damagePref,
    pivotCarry = null,
  } = params;

  const boardIds = new Set(boardUnits.map((u) => u.id));
  const activeTraitNames = new Set(
    (evaluation?.traits || [])
      .filter((t) => t.active && !t.isUnique)
      .map((t) => t.name)
  );
  const picked = new Set<string>();
  const items: BenchKeepItem[] = [];

  const push = (
    champ: Champion | undefined,
    tag: string,
    reason: string,
    priority: 'must' | 'good',
    maxCost = 5
  ) => {
    if (!champ || champ.id === SMEECH.id || champ.id === SONA.id) return;
    if (champ.cost > maxCost) return;
    if (!canAppearAtLevel(champ, level)) return;
    if (boardIds.has(champ.id) || picked.has(champ.id)) return;
    picked.add(champ.id);
    items.push({ champion: champ, tag, reason, priority });
  };

  const acceptableLateCarry = (c: Champion): boolean => {
    if (isTankChampion(c)) return true;
    if (damagePref) {
      const pref = getChampionDmgPref(c);
      if (pref && pref !== damagePref) return false;
    }
    if (isMeleeCarryChampion(c) && !collabIdSet.has(c.id)) return false;
    return true;
  };

  const addPivotPartners = (maxCost: number, count = 2) => {
    if (!pivotCarry || !canAppearAtLevel(pivotCarry, level)) return;
    const pivotTraits = new Set(pivotCarry.traits);
    const pref = getChampionDmgPref(pivotCarry) || damagePref;
    const scorePartner = (c: Champion) => {
      const shared = c.traits.filter((t) => pivotTraits.has(t)).length;
      let s = shared * 14;
      if (!isTankChampion(c) && pref && getChampionDmgPref(c) === pref) s += 6;
      if (isMeleeCarryChampion(c)) s -= 4;
      s -= c.cost * 0.2;
      return s;
    };
    const partners = pool
      .filter(
        (c) =>
          c.cost <= maxCost &&
          !boardIds.has(c.id) &&
          !picked.has(c.id) &&
          c.id !== SMEECH.id &&
          c.id !== SONA.id &&
          !isRestrictedUnlock(c)
      )
      .filter((c) => {
        const sharesTrait = c.traits.some((t) => pivotTraits.has(t));
        const sameDmg = !isTankChampion(c) && pref && getChampionDmgPref(c) === pref;
        return sharesTrait || sameDmg;
      })
      .sort((a, b) => scorePartner(b) - scorePartner(a));
    for (const c of partners.slice(0, count)) {
      const shared = c.traits.filter((t) => pivotTraits.has(t));
      push(
        c,
        `围绕${pivotCarry.name}`,
        shared.length > 0
          ? `与嫖到的核心【${pivotCarry.name}】共享【${shared.join('/')}】羁绊，前期围绕它平滑过渡`
          : `同为${pref === 'ap' ? '法术' : '物理'}输出路线，可无缝继承同一套过渡装`,
        'must',
        maxCost
      );
    }
  };

  if (stageKey === 'early') {
    // 4-5级商店几乎只有 1-3 费，严禁推荐 4/5 费卡
    const maxCost = 3;
    if (!inspirationDone) {
      const collabOffBoard = pool
        .filter((c) => c.cost <= maxCost && collabIdSet.has(c.id) && !boardIds.has(c.id))
        .sort((a, b) => a.cost - b.cost);
      for (const c of collabOffBoard.slice(0, 2)) {
        push(c, '低费合奏', '当前商店可刷到！凑3合奏尽早叠灵光并白嫖免费牌', 'must', maxCost);
      }
    }
    addPivotPartners(maxCost, 2);
    // 下一阶段(5/6级)过渡衔接卡
    for (const c of nextStageUnits.filter((u) => u.cost <= maxCost).slice(0, 2)) {
      push(c, '下阶段过渡', '商店白嫖到顺手留着，拉人口直接上场无缝衔接', 'must', maxCost);
    }
    // 1-3费爵士乐挂件（卢锡安/巴德/加里奥）
    const jazzLow = pool
      .filter((c) => c.cost <= maxCost && c.traits.includes(JAZZ_TRAIT_NAME) && !boardIds.has(c.id))
      .sort((a, b) => a.cost - b.cost);
    if (jazzLow[0]) {
      push(jazzLow[0], '低费爵士', '中期凑2爵士核心挂件，看到可先留1张', 'good', maxCost);
    }
    // 1-2费心之钢单卡羁绊（凯隐/瑟提/伊泽瑞尔）
    const steelLow = pool
      .filter((c) => c.cost <= 2 && c.traits.includes('心之钢') && !boardIds.has(c.id))
      .sort((a, b) => a.cost - b.cost);
    if (steelLow[0]) {
      push(steelLow[0], '心之钢钥匙', '单卡白嫖1条非单人羁绊，前期打工&9级凑羁绊都能用', 'good', maxCost);
    }
    // 1-3费前排联动对子补充
    const frontLow = pool
      .filter(
        (c) =>
          c.cost <= maxCost &&
          c.isFrontline &&
          !boardIds.has(c.id) &&
          c.traits.some((t) => activeTraitNames.has(t))
      )
      .sort((a, b) => a.cost - b.cost);
    for (const c of frontLow.slice(0, 2)) {
      push(c, '前排对子', '能与当前阵容联动，谁先2星直接上场稳血', 'good', maxCost);
    }
  } else if (stageKey === 'mid' && level <= 6) {
    // 6级商店主刷 2-3 费，严禁推荐 4/5 费卡
    const maxCost = 3;
    if (!inspirationDone) {
      const collabOffBoard = pool
        .filter((c) => c.cost <= maxCost && collabIdSet.has(c.id) && !boardIds.has(c.id))
        .sort((a, b) => a.cost - b.cost);
      for (const c of collabOffBoard.slice(0, 2)) {
        push(c, '合奏叠灵光', '6级商店可稳定搜到，保持3合奏稳叠灵光', 'must', maxCost);
      }
    }
    addPivotPartners(maxCost, 2);
    // 7级衔接的 ≤3 费牌
    for (const c of nextStageUnits.filter((u) => u.cost <= maxCost).slice(0, 2)) {
      push(c, '7级衔接牌', '拉7人口可直接补强羁绊，白嫖到必留', 'good', maxCost);
    }
    // 2-3费爵士核心（卢锡安/巴德/加里奥）
    const jazzMid = pool
      .filter((c) => c.cost <= maxCost && c.traits.includes(JAZZ_TRAIT_NAME) && !boardIds.has(c.id))
      .sort((a, b) => b.cost - a.cost);
    if (jazzMid[0]) {
      push(jazzMid[0], '爵士核心', '配合加里奥/卢锡安/巴德开2爵士，中期战力质变', 'must', maxCost);
    }
    // 3费高价值前排/枢纽卡
    const threeCostHubs = pool
      .filter(
        (c) =>
          c.cost === 3 &&
          !boardIds.has(c.id) &&
          (c.isFrontline || c.traits.length >= 3)
      )
      .sort((a, b) => b.traits.length - a.traits.length || Number(b.isFrontline) - Number(a.isFrontline));
    for (const c of threeCostHubs.slice(0, 2)) {
      push(c, '3费枢纽', '中期优质承伤/多羁绊卡，6-7级过渡极平滑', 'good', maxCost);
    }
  } else if (stageKey === 'mid') {
    // 7级：商店已有 10% 概率刷 4 费，严禁推荐 5 费卡
    const maxCost = 4;
    if (!inspirationDone) {
      const collabOffBoard = pool
        .filter((c) => c.cost <= maxCost && collabIdSet.has(c.id) && !boardIds.has(c.id))
        .sort((a, b) => a.cost - b.cost);
      for (const c of collabOffBoard.slice(0, 2)) {
        push(c, '合奏叠灵光', '7级已能刷到，趁中期补齐/维持3合奏', 'must', maxCost);
      }
    }
    addPivotPartners(maxCost, 2);
    // 8级即将用到的 4 费核心前排/主C（7级白嫖到直接留）
    for (const c of nextStageUnits.filter((u) => u.cost === 4).slice(0, 2)) {
      push(c, '8级4费核心', '7级10%概率白嫖到必留！4-2拉8直接变核心', 'must', maxCost);
    }
    // ≤3费史密奇钥匙卡（心之钢低费）
    const keyLow = pool
      .filter((c) => c.cost <= 3 && c.traits.includes('心之钢') && !boardIds.has(c.id))
      .sort((a, b) => a.cost - b.cost);
    if (keyLow[0]) {
      push(keyLow[0], '史密奇钥匙', '单卡白嫖1条非单人羁绊，9级解锁极省格子', 'good', maxCost);
    }
  } else if (stageKey === 'lv8') {
    // 8级：主留 ≤4 费（史密奇解锁工具牌 + 4费追2星对子）；至多追加2张联动5费且明确标「8级白嫖/上9留」
    for (const c of lv9UnlockFastUnits.filter((u) => u.cost <= 4)) {
      push(c, '史密奇解锁牌', '拉9瞬间换上即可点亮9非单人羁绊，解锁完可立刻卖', 'must', 4);
    }
    for (const c of lv9SmeechUnits.filter((u) => u.cost === 4).slice(0, 2)) {
      push(c, '9级4费主力', '史密奇入场后继续上场的半高费核心，留对子追2星', 'must', 4);
    }
    const linkedFives = pool
      .filter(
        (c) =>
          c.cost === 5 &&
          !boardIds.has(c.id) &&
          acceptableLateCarry(c) &&
          c.traits.some((t) => activeTraitNames.has(t))
      )
      .slice(0, 2);
    for (const c of linkedFives) {
      const m = c.traits.filter((t) => activeTraitNames.has(t));
      push(c, '8级白嫖/上9留', `商店3%白嫖到必留！可补【${m[0]}】联动，勿硬D`, 'good', 5);
    }
  } else if (stageKey === 'lv9_unlock') {
    // 9级解锁：提示买到史密奇后立刻要换上的高费主力
    for (const c of lv9SmeechUnits.filter((u) => !boardIds.has(u.id)).slice(0, 5)) {
      push(
        c,
        '解锁后立刻换上',
        '买到史密奇后立刻卸下凑数牌，换上这张战力牌锁血',
        'must',
        5
      );
    }
  } else if (stageKey === 'lv9_smeech') {
    // 9级史密奇：为10级大成留联动5费补强
    const linkedFives = pool
      .filter((c) => c.cost === 5 && !boardIds.has(c.id) && acceptableLateCarry(c))
      .sort((a, b) => {
        const ma = a.traits.filter((t) => activeTraitNames.has(t)).length;
        const mb = b.traits.filter((t) => activeTraitNames.has(t)).length;
        return mb - ma || Number(b.isFrontline) - Number(a.isFrontline);
      })
      .slice(0, 3);
    for (const c of linkedFives) {
      const m = c.traits.filter((t) => activeTraitNames.has(t));
      push(
        c,
        m.length > 0 ? `10级联动·${m[0]}` : '10级5费补强',
        m.length > 0 ? `联动【${m.join('/')}】` : '10级补强',
        'must',
        5
      );
    }
    if (!inspirationDone) {
      const highCollab = pool
        .filter((c) => collabIdSet.has(c.id) && !boardIds.has(c.id))
        .sort((a, b) => b.cost - a.cost)
        .slice(0, 2);
      for (const c of highCollab) {
        push(c, '补灵光备用', '灵光未满20时用于补足最后几回合灵光进度', 'good', 5);
      }
    }
  } else {
    // 10级大成阶段：追2星5费和爵士摇摆位
    const jazzAlts = pool
      .filter((c) => c.traits.includes(JAZZ_TRAIT_NAME) && !boardIds.has(c.id))
      .slice(0, 2);
    for (const c of jazzAlts) {
      push(c, '爵士摇摆位', '若对方阵容难打，可灵活调整爵士挂件与站位', 'good', 5);
    }
    const fiveCostAlts = pool
      .filter((c) => c.cost === 5 && !boardIds.has(c.id) && acceptableLateCarry(c))
      .sort((a, b) => {
        const ma = a.traits.filter((t) => activeTraitNames.has(t)).length;
        const mb = b.traits.filter((t) => activeTraitNames.has(t)).length;
        return mb - ma || Number(b.isFrontline) - Number(a.isFrontline);
      })
      .slice(0, 3);
    for (const c of fiveCostAlts) {
      push(c, '5费二星摇摆', '哪张5费先2星就优先替换当前1星功能位', 'must', 5);
    }
  }

  return items.slice(0, 6);
}

function buildFlexAlternatives(params: {
  stageKey: StageKey;
  boardUnits: Champion[];
  evaluation: BoardEvaluation;
  pool: Champion[];
  minCost: number;
  maxCost: number;
  damagePref?: DamagePref;
  pivotCarry?: Champion | null;
}): FlexAlternativeGroup[] {
  const {
    stageKey,
    boardUnits,
    evaluation,
    pool,
    minCost,
    maxCost,
    damagePref,
    pivotCarry = null,
  } = params;
  const boardIds = new Set(boardUnits.map((u) => u.id));
  const activeTraitNames = new Set(
    evaluation.traits.filter((t) => t.active && !t.isUnique).map((t) => t.name)
  );
  const pivotTraits = new Set(pivotCarry?.traits || []);

  const getMatchedTraits = (c: Champion): string[] => {
    const out = c.traits.filter((t) => activeTraitNames.has(t));
    if (pivotCarry) {
      for (const t of c.traits) {
        if (pivotTraits.has(t) && !out.includes(t)) out.push(t);
      }
    }
    return out;
  };

  const scoreAlt = (c: Champion): number => {
    const matched = getMatchedTraits(c);
    let s = 0;
    if (c.cost >= minCost && c.cost <= maxCost) s += 30;
    else s -= 20;
    if (stageKey === 'lv8' || stageKey === 'lv9_smeech' || stageKey === 'lv10_cap') {
      s += unitCombatPower(c.cost) * 0.4;
    } else {
      s += c.cost * 5;
    }
    // 强烈鼓励能与当前阵容形成真实羁绊联动的备选（如努努顶主唱位）
    s += matched.length * 32;
    if (matched.length === 0) s -= 28;
    if (!isAnyUnlock(c)) s += 10;
    if (c.traits.includes(JAZZ_TRAIT_NAME)) s += 12;
    // 备选也必须服从全局输出路线，避免把物理阵推荐成法系备选
    if (!isTankChampion(c)) {
      const pref = getChampionDmgPref(c);
      if (damagePref && pref) s += pref === damagePref ? 18 : -14;
      if (isMeleeCarryChampion(c)) s -= 14;
    }
    if (pivotCarry) {
      const shared = c.traits.filter((t) => pivotTraits.has(t)).length;
      s += shared * 10;
    }
    return s;
  };

  const candidates = pool.filter(
    (c) =>
      !boardIds.has(c.id) &&
      c.cost >= minCost &&
      c.cost <= maxCost &&
      !isRestrictedUnlock(c)
  );

  // 优先挑有真实羁绊重叠的候选
  const pickTop = (list: Champion[]) => {
    const linked = list.filter((c) => getMatchedTraits(c).length > 0);
    const source = linked.length >= 2 ? linked : list;
    return source
      .sort((a, b) => scoreAlt(b) - scoreAlt(a))
      .slice(0, 4)
      .map((champion) => ({
        champion,
        matchedTraits: getMatchedTraits(champion),
      }));
  };

  const frontUnits = pickTop(candidates.filter((c) => c.isFrontline));
  const backUnits = pickTop(candidates.filter((c) => !c.isFrontline));

  const groups: FlexAlternativeGroup[] = [];
  if (frontUnits.length > 0) {
    groups.push({
      roleLabel: '前排自然来牌备选',
      hint: '优先替换同羁绊位（谁先2星上谁，绝不硬塞无羁绊孤儿卡）',
      champions: frontUnits.map((u) => u.champion),
      units: frontUnits,
    });
  }
  if (backUnits.length > 0) {
    groups.push({
      roleLabel: '输出 / 过渡 C 位备选',
      hint: '卡手或来牌不顺时，选同羁绊替代消化装备',
      champions: backUnits.map((u) => u.champion),
      units: backUnits,
    });
  }

  if (stageKey === 'lv9_unlock' || stageKey === 'lv8') {
    const keyMaxCost = stageKey === 'lv8' ? 4 : maxCost;
    const keyAlts = pool
      .filter(
        (c) =>
          c.cost <= keyMaxCost &&
          !boardIds.has(c.id) &&
          !isAnyUnlock(c) &&
          (c.traits.length >= 3 || c.traits.includes('心之钢') || c.traits.includes('R&B'))
      )
      .sort((a, b) => b.traits.length - a.traits.length || a.cost - b.cost)
      .slice(0, 4);
    if (keyAlts.length > 0) {
      groups.push({
        roleLabel: '凑9羁绊万能替代卡',
        hint: '3羁绊枢纽卡或单卡羁绊（心之钢/R&B），谁先摸到用谁解锁史密奇',
        champions: keyAlts,
        units: keyAlts.map((champion) => ({
          champion,
          matchedTraits: getMatchedTraits(champion),
        })),
      });
    }
  }

  return groups;
}

function buildRollAdvice(params: {
  stageKey: StageKey;
  variantKey: string;
  inspirationDone: boolean;
  inspirationCount: number;
  diagnosis: CollabDiagnosis;
}): RollAdvice {
  const { stageKey, variantKey, inspirationDone, inspirationCount, diagnosis } = params;
  const remain = Math.max(0, 20 - inspirationCount);

  if (stageKey === 'early') {
    return {
      verdict: 'no_roll',
      verdictLabel: '基本不主动 D 牌',
      targetGold: '保 30~50 金利息',
      whenToRoll: [
        '一般情况绝不D牌！只有「想走连胜且场上 ≥2 个对子」时可在 2-5 最多小D 1~2 下。',
      ],
      whenToHold: [
        '优先用自然来的 2 星低费卡+前排羁绊打工，2 阶段省下的每一块钱都是上 9/10 的资本。',
      ],
    };
  }

  if (stageKey === 'mid') {
    if (variantKey === 'mid_6') {
      return {
        verdict: 'light_roll',
        verdictLabel: '3-2 可视情况小 D 保连胜',
        targetGold: '底线留 30 金',
        whenToRoll: [
          '处于连胜中且前排/核心打工有 2 个以上对子：3-2 拉 6 后小 D 2~3 次合出 2 星保 5 连胜！',
          !inspirationDone && diagnosis.lowCostCount >= 2
            ? '合奏只差 1 张开出 3 合奏时，可轻搜 10~14 金提前启动叠灵光。'
            : '血量跌破 65 且场面全 1 星，可小 D 止血，避免 3 阶段被满入。',
        ],
        whenToHold: [
          '血量健康（>75）且场面已有 2 星前排：直接停手吃 50 金利息上 7/8。',
        ],
      };
    }
    return {
      verdict: 'light_roll',
      verdictLabel: '3-5/4-1 节奏点判断',
      targetGold: '底线留 30~40 金',
      whenToRoll: [
        '3 阶段连胜中断风险高或手握大量 3/4 费对子：可 D 到 30 金提质量保连胜。',
        '场上 1 星多、血量 <60：别硬扛，提 1~2 张 2 星前排稳住血线再存钱。',
      ],
      whenToHold: [
        '血量 >70 且有经济海克斯：7 级不留恋，直接忍住存钱 4-2 拉 8！',
      ],
    };
  }

  if (stageKey === 'lv8') {
    return {
      verdict: 'stabilize_roll',
      verdictLabel: inspirationDone
        ? '4-2 小 D 锁血 · 可丢低费合奏'
        : '4-2 必稳血 · D 2星高费前排',
      targetGold: '底线留 20~30 金',
      whenToRoll: [
        '4-2 拉 8 后必须主动 D 到「能打过大部分人」（至少 1~2 张 2 星 4 费前排或主 C），保住血量才能活到 9/10 级。',
        '如果连胜状态好，主动搜 2 星 4 费提速施压，拉开全员经济差距。',
        inspirationDone
          ? '灵光已满 20！现在可以直接卖掉低费合奏换 2 星高费前排锁血。'
          : `灵光还差 ${remain} 次：D 牌时尽量保住 3 合奏，除非换上高费 2 星能立刻稳血。`,
      ],
      whenToHold: [
        '如果白嫖到 2 星 4 费前排且血量 >65，立刻停 D 攒钱准备 4-7/5-1 拉 9 解锁史密奇！',
      ],
    };
  }

  if (stageKey === 'lv9_unlock') {
    return {
      verdict: 'light_roll',
      verdictLabel: '拉 9 搜齐凑数牌即停',
      targetGold: '至少留 7 金+刷新费买史密奇',
      whenToRoll: [
        '只 D 备战席缺少的凑羁绊工具卡（尤其是低费 3 羁绊卡），点亮 9 个非单人羁绊立刻停手。',
        '解锁条件达成后，下一次商店刷新必出史密奇，务必留够 7 金买下。',
      ],
      whenToHold: [
        '不要在凑数形态下浪费钱去 D 凑数卡的 2 星！买到史密奇后立刻切回高费实战阵。',
      ],
    };
  }

  if (stageKey === 'lv9_smeech') {
    return {
      verdict: 'cap_or_allin',
      verdictLabel: inspirationDone
        ? '血好冲 10 / 血差 9 级 D 干'
        : `血好补灵光冲 10（差 ${remain}）`,
      targetGold: '冲10需存 50 金+',
      whenToRoll: [
        '血量低于 30 或容错仅剩 1~2 波：放弃 10 级，在 9 级大 D 2 星史密奇 + 2 星高费前排稳吃分！',
        '刚换掉解锁工具卡、场面战力太虚时：先 D 出 2 星史密奇或 1~2 张 2 星 4/5 费前排止血。',
      ],
      whenToHold: [
        '血量 >45 且 1 星史密奇带 2 星前排能稳住：直接停 D 攒钱 5-5 ~ 6-1 上 10 级找娑娜！',
      ],
    };
  }

  return {
    verdict: 'cap_or_allin',
    verdictLabel: '10 级大成 · All-In 提质量',
    targetGold: '0 金 All-In 搜 2 星双 7 费',
    whenToRoll: [
      '上 10 级后全力 D 出 2 星娑娜 + 2 星史密奇 + 全员 2 星 4/5 费前排！',
      '高费单卡质量远高于多一个低费小羁绊，看到强力 2 星 5 费随时替换 1 星功能牌。',
    ],
    whenToHold: [
      '如果已经全员 2 星稳吃鸡，再考虑卡利息追 3 星 4 费或 3 星 5 费上限。',
    ],
  };
}

interface SearchConfig {
  targetSize: number;
  pool: Champion[];
  lockedUnits: Champion[];
  ctx: FastContext;
  collabIdSet: ReadonlySet<string>;
  emblems: EmblemMap;
  seed: number;
  restarts: number;
  scoreFn: (units: Champion[], m: FastMetrics) => number;
  mustSatisfy?: (m: FastMetrics) => boolean;
}

function optimizeBoard(config: SearchConfig): {
  units: Champion[];
  evaluation: BoardEvaluation;
  score: number;
} {
  const {
    targetSize,
    pool,
    lockedUnits,
    ctx,
    collabIdSet,
    emblems,
    seed,
    restarts,
    scoreFn,
    mustSatisfy,
  } = config;
  const rng = mulberry32(seed);
  const lockedIds = new Set(lockedUnits.map((u) => u.id));
  const freePool = pool.filter((c) => !lockedIds.has(c.id));
  const freeSlots = Math.max(0, targetSize - lockedUnits.length);

  let bestUnits: Champion[] = [...lockedUnits];
  let bestMetrics = fastEval(ctx, bestUnits);
  let bestScore = -Infinity;

  const sortedByTraitValue = [...freePool].sort((a, b) => {
    const ta = ctx.champTraitIndices.get(a.id)!.length;
    const tb = ctx.champTraitIndices.get(b.id)!.length;
    if (tb !== ta) return tb - ta;
    return a.cost - b.cost;
  });

  const runOnce = (mode: 'greedy' | 'trait' | 'random') => {
    const board: Champion[] = [...lockedUnits];
    let currentM = fastEval(ctx, board);
    let currentScore = scoreFn(board, currentM);

    if (mode === 'random') {
      const shuffled = [...freePool].sort(() => rng() - 0.5);
      for (const c of shuffled) {
        if (board.length >= targetSize) break;
        if (fastCanCoexist(ctx, board, c)) board.push(c);
      }
      currentM = fastEval(ctx, board);
      currentScore = scoreFn(board, currentM);
    } else {
      const sampleList = mode === 'trait' ? sortedByTraitValue.slice(0, 42) : freePool;
      while (board.length < targetSize) {
        let pick: Champion | null = null;
        let pickScore = -Infinity;
        for (let k = 0; k < sampleList.length; k++) {
          const c = sampleList[k];
          if (!fastCanCoexist(ctx, board, c)) continue;
          board.push(c);
          const m = fastEval(ctx, board);
          const s = scoreFn(board, m) + rng() * (mode === 'greedy' ? 0.5 : 3);
          board.pop();
          if (s > pickScore) {
            pickScore = s;
            pick = c;
          }
        }
        if (!pick) break;
        board.push(pick);
        currentM = fastEval(ctx, board);
        currentScore = scoreFn(board, currentM);
      }
    }

    // 1-swap 局部搜索
    let improved = true;
    let guard = 0;
    while (improved && guard < 14) {
      improved = false;
      guard++;
      for (let i = lockedUnits.length; i < board.length; i++) {
        const orig = board[i];
        let localBest: Champion | null = null;
        let localBestScore = currentScore;

        for (let k = 0; k < freePool.length; k++) {
          const cand = freePool[k];
          if (cand.id === orig.id) continue;
          if (!fastCanCoexist(ctx, board, cand, i)) continue;
          board[i] = cand;
          const m = fastEval(ctx, board);
          const s = scoreFn(board, m);
          if (s > localBestScore + 1e-6) {
            localBestScore = s;
            localBest = cand;
          }
        }

        if (localBest) {
          board[i] = localBest;
          currentM = fastEval(ctx, board);
          currentScore = localBestScore;
          improved = true;
        } else {
          board[i] = orig;
        }
      }
    }

    // 针对性 2-swap 破局（仅当硬约束未满足时）
    if (mustSatisfy && !mustSatisfy(currentM) && freeSlots >= 2) {
      const topTraitPool = sortedByTraitValue.slice(0, 24);
      outer: for (let i = lockedUnits.length; i < board.length; i++) {
        for (let j = i + 1; j < board.length; j++) {
          const origI = board[i];
          const origJ = board[j];
          for (let a = 0; a < topTraitPool.length; a++) {
            const ca = topTraitPool[a];
            if (!fastCanCoexist(ctx, board, ca, i, j)) continue;
            for (let b = a + 1; b < topTraitPool.length; b++) {
              const cb = topTraitPool[b];
              if (ctx.champIsAkali.get(ca.id) && ctx.champIsAkali.get(cb.id)) continue;
              if (!fastCanCoexist(ctx, board, cb, i, j)) continue;
              board[i] = ca;
              board[j] = cb;
              const m = fastEval(ctx, board);
              if (mustSatisfy(m)) {
                currentM = m;
                currentScore = scoreFn(board, m);
                break outer;
              }
            }
          }
          board[i] = origI;
          board[j] = origJ;
        }
      }
    }

    const ok = !mustSatisfy || mustSatisfy(currentM);
    const bestOk = !mustSatisfy || mustSatisfy(bestMetrics);
    if ((ok && !bestOk) || (ok === bestOk && currentScore > bestScore)) {
      bestUnits = [...board];
      bestMetrics = currentM;
      bestScore = currentScore;
    }
  };

  for (let r = 0; r < restarts; r++) {
    runOnce(r === 0 ? 'greedy' : r === 1 ? 'trait' : 'random');
  }

  return {
    units: bestUnits,
    evaluation: evaluateBoard(bestUnits, collabIdSet, emblems),
    score: bestScore,
  };
}

function resolveDamageFocus(params: {
  anchorCarry: Champion | null;
  collabIdSet: ReadonlySet<string>;
  latePool: Champion[];
  useMetaStrength: boolean;
  metaStats: MetaStatsSnapshot;
}): DamagePref {
  const { anchorCarry, collabIdSet, latePool, useMetaStrength, metaStats } = params;
  if (anchorCarry) {
    const anchorType = getChampionDmgType(anchorCarry);
    if (anchorType === 1) return 'ap';
    if (anchorType === 2) return 'ad';
  }

  // 先估算终局 4/5 费主C池的输出类别，再把该路线反推回前中期所有阶段
  const metaIndex = useMetaStrength ? buildMetaStrengthIndex(metaStats) : null;
  let apScore = 0;
  let adScore = 0;
  for (const c of latePool) {
    if (c.cost < 4 || c.cost > 5 || isTankChampion(c)) continue;
    const dt = getChampionDmgType(c);
    if (dt !== 1 && dt !== 2) continue;
    let w = unitCombatPower(c.cost) * 0.5;
    if (collabIdSet.has(c.id)) w += 22;
    if (c.traits.includes(JAZZ_TRAIT_NAME) || c.traits.includes('舞者')) w += 8;
    if (c.traits.some((t) => (SONA_PRODUCER_BANDS as readonly string[]).includes(t))) {
      w += 4;
    }
    const metaScore = metaIndex?.unitScoreMap.get(c.id);
    if (metaScore !== undefined) w += Math.max(-10, Math.min(18, metaScore * 0.25));
    // 降低近战战士（永恩/亚索/李青等）成为默认终局主C的权重
    if (isMeleeCarryChampion(c)) w *= 0.45;
    else w += 6;
    if (dt === 1) apScore += w;
    else adScore += w;
  }
  if (apScore === 0 && adScore === 0) return 'ap';
  if (Math.abs(apScore - adScore) < 0.001) return 'ap';
  return apScore >= adScore ? 'ap' : 'ad';
}

function makeVariant(params: {
  key: string;
  label: string;
  level: number;
  badge?: string;
  description: string;
  units: Champion[];
  evaluation: BoardEvaluation;
  score: number;
  prevUnits: Champion[];
  collabIdSet: ReadonlySet<string>;
  coachingTips: string[];
  economyTip: string;
  benchPrepUnits?: Champion[];
  temporaryUnlockUnits?: Champion[];
  keepOnBench: BenchKeepItem[];
  flexAlternatives: FlexAlternativeGroup[];
  rollAdvice: RollAdvice;
  boardMode?: 'collab107' | 'pivot84';
  pinnedCores?: { carryIds?: string[]; tankIds?: string[] };
  damageFocus?: DamagePref;
}): StageVariant {
  const unlockWarning = params.units
    .filter((u) => u.id !== SMEECH.id && u.id !== SONA.id && UNLOCK_CONDITIONS[u.name])
    .map((u) => `${u.name}：${UNLOCK_CONDITIONS[u.name].condition}`);

  const pinnedCarrySet = new Set(params.pinnedCores?.carryIds || []);
  const pinnedTankSet = new Set(params.pinnedCores?.tankIds || []);

  return {
    key: params.key,
    label: params.label,
    level: params.level,
    badge: params.badge,
    description: params.description,
    units: params.units,
    placedUnits: autoPositionBoard(
      params.units,
      params.collabIdSet,
      params.boardMode || 'collab107',
      params.pinnedCores,
      params.damageFocus
    ),
    evaluation: params.evaluation,
    diffFromPrev: computeDiff(params.prevUnits, params.units),
    benchPrepUnits: params.benchPrepUnits,
    temporaryUnlockUnits: params.temporaryUnlockUnits,
    keepOnBench: params.keepOnBench,
    flexAlternatives: params.flexAlternatives,
    rollAdvice: params.rollAdvice,
    coachingTips: params.coachingTips,
    economyTip: params.economyTip,
    unlockWarning: unlockWarning.length > 0 ? unlockWarning : undefined,
    coreSummary: buildCoreSummary(
      params.units,
      params.evaluation,
      pinnedCarrySet,
      pinnedTankSet,
      params.damageFocus
    ),
    score: Math.round(params.score),
  };
}

/**
 * 构建完整 6 阶段路线图（核心入口）
 */
export function generateMatchPlan(
  collabIds: string[],
  options: OptimizerOptions
): MatchPlan {
  const start = performance.now();
  const {
    emblems,
    excludeHardUnlocks,
    inspirationCount = 0,
    pivotCarryId = null,
    coreCarryIds = [],
    coreTankIds = [],
    useMetaStrength = true,
    metaStats = DEFAULT_META_STATS,
  } = options;
  const inspirationDone = inspirationCount >= 20;
  const remainInsp = Math.max(0, 20 - inspirationCount);

  const uniqueCollabIds = Array.from(new Set(collabIds)).filter((id) => id !== SONA.id);
  const collabIdSet = new Set<string>(uniqueCollabIds);

  const resolveUniqueChamps = (ids: string[], maxCount: number): Champion[] => {
    const out: Champion[] = [];
    const seen = new Set<string>();
    for (const id of ids) {
      if (out.length >= maxCount || seen.has(id)) continue;
      const c = CHAMPION_BY_ID.get(id);
      if (c && c.id !== BARON.id) {
        seen.add(id);
        out.push(c);
      }
    }
    return out;
  };
  const pivotCarryCandidate = pivotCarryId ? CHAMPION_BY_ID.get(pivotCarryId) || null : null;
  const pivotCarry =
    pivotCarryCandidate && pivotCarryCandidate.cost <= 4 ? pivotCarryCandidate : null;

  // 嫖到的 4 费卡作为全局主C锚点：前期/中期/8级必上场，终局也保持同一输出路线
  const rawPinnedCarries = resolveUniqueChamps(coreCarryIds, 2);
  const pinnedCarries: Champion[] = [];
  const seenPinnedCarry = new Set<string>();
  const addPinnedCarry = (c: Champion | null | undefined) => {
    if (!c || seenPinnedCarry.has(c.id) || pinnedCarries.length >= 2) return;
    seenPinnedCarry.add(c.id);
    pinnedCarries.push(c);
  };
  addPinnedCarry(pivotCarry);
  for (const c of rawPinnedCarries) addPinnedCarry(c);

  const pinnedTanks = resolveUniqueChamps(coreTankIds, 2);
  const pinnedCarrySet = new Set(pinnedCarries.map((c) => c.id));
  const pinnedTankSet = new Set(pinnedTanks.map((c) => c.id));
  const pinnedCores =
    pinnedCarries.length > 0 || pinnedTanks.length > 0
      ? {
          carryIds: pinnedCarries.map((c) => c.id),
          tankIds: pinnedTanks.map((c) => c.id),
        }
      : undefined;

  const basePool = CHAMPIONS.filter((c) => {
    if (c.id === SMEECH.id || c.id === SONA.id || c.id === BARON.id) return false;
    if (c.cost === 7) return false;
    if (excludeHardUnlocks && isRestrictedUnlock(c) && !collabIdSet.has(c.id)) return false;
    return true;
  });

  const latePool = CHAMPIONS.filter((c) => {
    if (c.id === SMEECH.id || c.id === SONA.id || c.id === BARON.id) return false;
    if (excludeHardUnlocks && isRestrictedUnlock(c) && !collabIdSet.has(c.id)) return false;
    return true;
  });

  const noUnlockPool = CHAMPIONS.filter((c) => {
    if (c.cost >= 7) return false;
    return !isAnyUnlock(c);
  });

  // 先定终局输出类型，再反推所有阶段
  const anchorCarry = pinnedCarries.find((c) => !isTankChampion(c)) || null;
  const damageFocus = resolveDamageFocus({
    anchorCarry,
    collabIdSet,
    latePool,
    useMetaStrength,
    metaStats,
  });

  const routeLabel = damageFocus === 'ap' ? 'AP法系' : 'AD物理';
  const routeItemHint =
    damageFocus === 'ap' ? '眼泪/大棒/拳套（法系输出装）' : '大剑/反曲弓/拳套（物理输出装）';
  const pivotRouteTip = pivotCarry
    ? `本局嫖到 4 费核心【${pivotCarry.name}】，前中期围绕它搭同系羁绊过渡，终局主C仍保持【${routeLabel}】`
    : `全局输出路线已锁定为【${routeLabel}】，所有阶段只围绕同类型主C过渡`;

  const ctx = createFastContext(collabIdSet, emblems, {
    useMetaStrength,
    metaStats,
    pinnedCarrySet,
    pinnedTankSet,
    damagePref: damageFocus,
  });
  const baseSeed = hashStrings([
    ...uniqueCollabIds,
    ...pinnedCarries.map((c) => `c:${c.id}`),
    ...pinnedTanks.map((c) => `t:${c.id}`),
    pivotCarry ? `p:${pivotCarry.id}` : '',
    damageFocus,
    useMetaStrength ? 'meta:1' : 'meta:0',
  ]);
  const diagnosis = analyzeCollabPool(uniqueCollabIds);

  const makeKeepOnBench = (params: Parameters<typeof buildKeepOnBench>[0]) =>
    buildKeepOnBench({ ...params, collabIdSet, damagePref: damageFocus, pivotCarry });
  const makeFlexAlternatives = (params: Parameters<typeof buildFlexAlternatives>[0]) =>
    buildFlexAlternatives({ ...params, damagePref: damageFocus, pivotCarry });

  const mergeLocked = (base: Champion[], maxTotal: number, maxCost = 7): Champion[] => {
    const out: Champion[] = [];
    const seen = new Set<string>();
    for (const c of base) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      out.push(c);
    }
    for (const c of [...pinnedCarries, ...pinnedTanks]) {
      if (out.length >= maxTotal) break;
      if (c.cost > maxCost || seen.has(c.id)) continue;
      if (c.id === SMEECH.id || c.id === SONA.id || c.id === BARON.id) continue;
      if (isAkaliVariant(c) && out.some((u) => isAkaliVariant(u))) continue;
      seen.add(c.id);
      out.push(c);
    }
    return out;
  };

  const continuityScore = (units: Champion[], prevSet: Set<string>, weight: number) => {
    let s = 0;
    for (let i = 0; i < units.length; i++) {
      if (prevSet.has(units[i].id)) s += weight;
    }
    return s;
  };

  const weightedContinuity = (
    units: Champion[],
    prevSet: Set<string>,
    highWeight: number,
    lowWeight: number,
    minHighCost = 3
  ) => {
    let s = 0;
    for (let i = 0; i < units.length; i++) {
      if (prevSet.has(units[i].id)) {
        s += units[i].cost >= minHighCost ? highWeight : lowWeight;
      }
    }
    return s;
  };

  const easyUnlockPenalty = (units: Champion[], lockedId?: string | null) => {
    let p = 0;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.id === lockedId) continue;
      if (ctx.champIsAnyUnlock.get(u.id) && !ctx.champIsCollab.get(u.id)) {
        p += 10;
      }
    }
    return p;
  };

  const balanceScore = (m: FastMetrics, minFront: number, minBack: number) => {
    let s = 0;
    if (m.frontlineCount >= minFront) s += 18;
    else s -= (minFront - m.frontlineCount) * 32;
    if (m.backlineCount >= minBack) s += 12;
    else s -= (minBack - m.backlineCount) * 24;
    return s;
  };

  // ==================== 阶段 1：前期过渡 (4 / 5 人口) ====================
  const early4Pool = basePool.filter((c) => c.cost <= 2 && canAppearAtLevel(c, 4));
  const early5Pool = basePool.filter((c) => c.cost <= 3 && canAppearAtLevel(c, 5));

  const scoreEarly = (units: Champion[], m: FastMetrics, target: number) => {
    let s = m.totalCost * 6;
    s += m.activeNonUniqueCount * 22;
    s += m.activeUniqueCount * 10;
    s -= m.orphanCount * 20;
    if (!inspirationDone) {
      if (m.collabBreakpoint >= 3) s += 65;
      else s += m.collabCount * 12;
    }
    s += balanceScore(m, 2, target >= 5 ? 2 : 1);
    if (m.jazzBreakpoint > 0) s += 18 + m.jazzBonusPct * 4;
    s += focusPowerBonus(m, damageFocus, 0.55);
    for (let i = 0; i < units.length; i++) {
      const id = units[i].id;
      if (ctx.champIsAnyUnlock.get(id)) s -= 6;
      if (!inspirationDone && ctx.champIsCollab.get(id)) s += 5;
    }
    return s;
  };

  // 嫖到的 4 费卡是玩家已拥有的牌，不占用商店概率，但仍遵守解锁等级门槛
  const earlierPivotAt4 =
    pivotCarry && canAppearAtLevel(pivotCarry, 4) ? [pivotCarry] : [];
  const earlierPivotAt5 =
    pivotCarry && canAppearAtLevel(pivotCarry, 5) ? [pivotCarry] : [];

  const early4 = optimizeBoard({
    targetSize: 4,
    pool: early4Pool,
    lockedUnits: earlierPivotAt4,
    ctx,
    collabIdSet,
    emblems,
    seed: baseSeed + 101,
    restarts: 5,
    scoreFn: (u, m) => scoreEarly(u, m, 4),
  });

  const early4Set = new Set(early4.units.map((u) => u.id));
  const early5 = optimizeBoard({
    targetSize: 5,
    pool: early5Pool,
    lockedUnits: earlierPivotAt5,
    ctx,
    collabIdSet,
    emblems,
    seed: baseSeed + 102,
    restarts: 5,
    scoreFn: (u, m) =>
      scoreEarly(u, m, 5) + continuityScore(u, early4Set, 40),
  });

  // ==================== 阶段 2：中期稳血 (6 / 7 人口) ====================
  const mid6Pool = basePool.filter((c) => c.cost <= 3 && canAppearAtLevel(c, 6));
  const mid7Pool = basePool.filter((c) => c.cost <= 4 && canAppearAtLevel(c, 7));

  const early5Set = new Set(early5.units.map((u) => u.id));
  const scoreMid = (
    units: Champion[],
    m: FastMetrics,
    prevSet: Set<string>,
    level: number,
    ignoreCollab = false
  ) => {
    let s = sumCombatPower(units) * 0.4 + m.totalCost * 4;
    s += m.activeNonUniqueCount * 20;
    s += m.activeUniqueCount * 10;
    s -= m.orphanCount * 24;
    if (!ignoreCollab && !inspirationDone) {
      if (m.collabBreakpoint >= 5) s += 90;
      else if (m.collabBreakpoint >= 3) s += 78;
      else s += m.collabCount * 10;
    }
    if (m.jazzBreakpoint > 0) s += 26 + m.jazzBonusPct * 6;
    s += balanceScore(m, level >= 7 ? 3 : 2, 2);
    s += focusPowerBonus(m, damageFocus, 0.65);
    s -= m.highCostUnpinnedMeleeCarryCount * 55;
    s += continuityScore(units, prevSet, ignoreCollab ? 24 : level >= 7 ? 42 : 34);
    if (ignoreCollab) {
      // 没来合奏时保血过渡：控 4 费数量 0~2，尽量前排扎实+主 C 带装备
      if (m.fourCostCount >= 1 && m.fourCostCount <= 2) s += 24;
      else if (m.fourCostCount > 2) s -= (m.fourCostCount - 2) * 26;
      s += m.coreSupportCount * 12;
    }
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.cost <= 3 && ctx.champIsAnyUnlock.get(u.id)) s -= 6;
      if (!ignoreCollab && !inspirationDone && ctx.champIsCollab.get(u.id)) s += 4;
    }
    return s;
  };

  const pivotAt6 =
    pivotCarry && canAppearAtLevel(pivotCarry, 6) ? [pivotCarry] : [];
  const pivotAt7 =
    pivotCarry && canAppearAtLevel(pivotCarry, 7) ? [pivotCarry] : [];

  const mid6 = optimizeBoard({
    targetSize: 6,
    pool: mid6Pool,
    lockedUnits: pivotAt6,
    ctx,
    collabIdSet,
    emblems,
    seed: baseSeed + 201,
    restarts: 5,
    scoreFn: (u, m) => scoreMid(u, m, early5Set, 6, false),
  });

  const mid6Set = new Set(mid6.units.map((u) => u.id));
  const mid7 = optimizeBoard({
    targetSize: 7,
    pool: mid7Pool,
    lockedUnits: pivotAt7,
    ctx,
    collabIdSet,
    emblems,
    seed: baseSeed + 202,
    restarts: 5,
    scoreFn: (u, m) => scoreMid(u, m, mid6Set, 7, false),
  });

  const mid7NoCollab = optimizeBoard({
    targetSize: 7,
    pool: mid7Pool,
    lockedUnits: pivotAt7,
    ctx,
    collabIdSet,
    emblems,
    seed: baseSeed + 203,
    restarts: 5,
    scoreFn: (u, m) => scoreMid(u, m, mid6Set, 7, true),
  });
  const mid7NoCollabSet = new Set(mid7NoCollab.units.map((u) => u.id));

  // ==================== 阶段 3：8人口三方案（严控 cost <= 4，1~2高费主坦 + 1~2同类高费主C） ====================
  const lv8Pool = basePool.filter((c) => c.cost <= 4 && canAppearAtLevel(c, 8));
  const mid7Set = new Set(mid7.units.map((u) => u.id));

  const lv8StructureBase: CompStructureConfig = {
    idealHighMin: 2,
    maxHighCost: 4,
    maxFiveCost: 0,
    targetHighCarryMin: 1,
    targetHighCarryMax: 2,
    preferSameDmg: true,
    dmgPref: damageFocus,
    rewardCoreSupport: 22,
  };

  const lv8LockedCombat = mergeLocked([], 4, 4);
  const lv8PoolWithPinned = [...lv8Pool];
  for (const c of lv8LockedCombat) {
    if (!lv8PoolWithPinned.some((u) => u.id === c.id)) lv8PoolWithPinned.push(c);
  }

  const lv8Collab = optimizeBoard({
    targetSize: 8,
    pool: lv8PoolWithPinned,
    lockedUnits: lv8LockedCombat,
    ctx,
    collabIdSet,
    emblems,
    seed: baseSeed + 301,
    restarts: 7,
    scoreFn: (units, m) => {
      let s = sumCombatPower(units) * 0.55;
      s -= m.oneCostCount > 2 ? (m.oneCostCount - 2) * 18 : 0;
      s -= m.orphanCount * 46;
      s += m.multiLinkCount * 10;
      s += m.activeNonUniqueCount * 20;
      s += m.activeUniqueCount * 10;
      s += compStructureScore(m, lv8StructureBase);
      s += focusPowerBonus(m, damageFocus, 0.32);
      s += m.metaScore * 0.35;
      if (m.collabBreakpoint >= 3) s += 110;
      if (m.collabBreakpoint >= 5) s += 18;
      if (m.jazzBreakpoint > 0) s += 28 + m.jazzBonusPct * 6;
      s += balanceScore(m, 3, 2);
      s += continuityScore(units, mid7Set, 24);
      s -= easyUnlockPenalty(units);
      return s;
    },
  });

  const lv8Combat = optimizeBoard({
    targetSize: 8,
    pool: lv8PoolWithPinned,
    lockedUnits: lv8LockedCombat,
    ctx,
    collabIdSet,
    emblems,
    seed: baseSeed + 302,
    restarts: 7,
    scoreFn: (units, m) => {
      let s = sumCombatPower(units) * 0.55;
      s -= m.oneCostCount > 2 ? (m.oneCostCount - 2) * 18 : 0;
      s -= m.orphanCount * 56;
      s += m.multiLinkCount * 10;
      s += m.activeNonUniqueCount * 22;
      s += m.activeUniqueCount * 6;
      s += compStructureScore(m, lv8StructureBase);
      s += focusPowerBonus(m, damageFocus, 0.32);
      s += m.core4ActiveTraitLinks * 4 + m.core4SupportUnits * 3;
      s += m.metaScore * 0.25;
      if (m.jazzBreakpoint > 0) s += 28 + m.jazzBonusPct * 6;
      s += balanceScore(m, 3, 2);
      let keptFromMid7 = 0;
      for (let i = 0; i < units.length; i++) {
        if (mid7Set.has(units[i].id)) keptFromMid7++;
      }
      s += keptFromMid7 * 26;
      if (!pinnedCores && keptFromMid7 < 3) {
        s -= (3 - keptFromMid7) * 55;
      }
      s -= easyUnlockPenalty(units);
      return s;
    },
  });

  // 方案 C：迫降 84 保分版（严格限定 cost <= 4，与嫖牌核心/锁定主C及全局输出路线一致）
  const lv8Pool84 = basePool.filter((c) => c.cost <= 4);
  const lv8Locked84 = mergeLocked(pivotCarry ? [pivotCarry] : [], 4, 4);
  for (const c of lv8Locked84) {
    if (!lv8Pool84.some((u) => u.id === c.id)) lv8Pool84.push(c);
  }

  const lv8Pivot84 = optimizeBoard({
    targetSize: 8,
    pool: lv8Pool84,
    lockedUnits: lv8Locked84,
    ctx,
    collabIdSet,
    emblems,
    seed: baseSeed + 303 + (pivotCarry ? hashStrings([pivotCarry.id]) % 997 : 0),
    restarts: 9,
    scoreFn: (units, m) => {
      let s = sumCombatPower(units) * 0.55;
      s -= m.oneCostCount > 2 ? (m.oneCostCount - 2) * 18 : 0;
      s -= m.orphanCount * 56;
      s += m.multiLinkCount * 12;
      s += m.activeNonUniqueCount * 22;
      s += m.activeUniqueCount * 6;
      s += compStructureScore(m, {
        ...lv8StructureBase,
        dmgPref: damageFocus,
        rewardCoreSupport: 24,
      });
      s += focusPowerBonus(m, damageFocus, 0.32);
      s += m.core4ActiveTraitLinks * 6 + m.core4SupportUnits * 5;
      s += m.metaScore * 0.4;
      if (m.jazzBreakpoint > 0) s += 24 + m.jazzBonusPct * 6;
      s += balanceScore(m, 3, 2);
      s += pivotCarry
        ? continuityScore(units, mid7NoCollabSet, 8)
        : continuityScore(units, mid7NoCollabSet, 16) + continuityScore(units, mid7Set, 8);
      s -= easyUnlockPenalty(units, pivotCarry?.id);
      return s;
    },
  });

  const primaryLv8 = inspirationDone ? lv8Combat : lv8Collab;
  const lv8Set = new Set(primaryLv8.units.map((u) => u.id));

  // ==================== 阶段 4：9人口「解锁史密奇」双方案（临时凑羁绊工具阵） ====================
  const scoreLv9Unlock = (
    units: Champion[],
    m: FastMetrics,
    mode: 'combat' | 'fast_pve'
  ) => {
    let s =
      m.activeNonUniqueCount >= 9
        ? 2000 + (m.activeNonUniqueCount - 9) * 35
        : m.activeNonUniqueCount * 180;

    const sameHighCarry =
      damageFocus === 'ap' ? m.highCostApCarryCount : m.highCostAdCarryCount;
    const otherHighCarry =
      damageFocus === 'ap' ? m.highCostAdCarryCount : m.highCostApCarryCount;
    s += (sameHighCarry - otherHighCarry) * 24;
    s += focusPowerBonus(m, damageFocus, 0.45);
    s -= m.highCostUnpinnedMeleeCarryCount * 40;

    if (mode === 'combat') {
      s += sumCombatPower(units) * 0.9;
      s += m.activeUniqueCount * 12;
      if (!inspirationDone && m.collabBreakpoint >= 3) s += 45;
      if (m.jazzBreakpoint > 0) s += 36 + m.jazzBonusPct * 8;
      s += balanceScore(m, 3, 2);
      s += continuityScore(units, lv8Set, 4);
    } else {
      s += continuityScore(units, lv8Set, 45);
      let extraCost = 0;
      for (let i = 0; i < units.length; i++) {
        if (!lv8Set.has(units[i].id)) extraCost += units[i].cost;
      }
      s -= extraCost * 12;
      s += m.activeUniqueCount * 5;
    }
    return s;
  };

  const lv9UnlockCombat = optimizeBoard({
    targetSize: 9,
    pool: basePool,
    lockedUnits: [],
    ctx,
    collabIdSet,
    emblems,
    seed: baseSeed + 401,
    restarts: 10,
    scoreFn: (u, m) => scoreLv9Unlock(u, m, 'combat'),
    mustSatisfy: (m) => m.activeNonUniqueCount >= 9,
  });

  if (lv9UnlockCombat.evaluation.activeNonUniqueCount < 9) {
    const retry = optimizeBoard({
      targetSize: 9,
      pool: noUnlockPool,
      lockedUnits: [],
      ctx,
      collabIdSet,
      emblems,
      seed: baseSeed + 499,
      restarts: 12,
      scoreFn: (u, m) => scoreLv9Unlock(u, m, 'combat'),
      mustSatisfy: (m) => m.activeNonUniqueCount >= 9,
    });
    if (retry.evaluation.activeNonUniqueCount > lv9UnlockCombat.evaluation.activeNonUniqueCount) {
      Object.assign(lv9UnlockCombat, retry);
    }
  }

  const lv9UnlockFast = optimizeBoard({
    targetSize: 9,
    pool: noUnlockPool,
    lockedUnits: [],
    ctx,
    collabIdSet,
    emblems,
    seed: baseSeed + 402,
    restarts: 10,
    scoreFn: (u, m) => scoreLv9Unlock(u, m, 'fast_pve'),
    mustSatisfy: (m) => m.activeNonUniqueCount >= 9,
  });

  const benchPrepUnits = lv9UnlockFast.units.filter((u) => !lv8Set.has(u.id));

  // ==================== 阶段 5：9人口「史密奇入场」双方案（围绕双C双坦，与解锁工具阵解耦） ====================
  const lv9Locked = mergeLocked([SMEECH], 5);
  const latePoolWithPinned = [...latePool];
  for (const c of [...pinnedCarries, ...pinnedTanks]) {
    if (c.id !== SMEECH.id && c.id !== SONA.id && c.id !== BARON.id) {
      if (!latePoolWithPinned.some((u) => u.id === c.id)) latePoolWithPinned.push(c);
    }
  }

  // 方案 A：高费九五实战版（2高费主坦 + 2核心输出 + 联动挂件，承接8级骨架）
  const lv9SmeechHighCap = optimizeBoard({
    targetSize: 9,
    pool: latePoolWithPinned,
    lockedUnits: lv9Locked,
    ctx,
    collabIdSet,
    emblems,
    seed: baseSeed + 501,
    restarts: 9,
    scoreFn: (units, m) => {
      let s = sumCombatPower(units) * 0.7;
      s -= m.oneCostCount * 34;
      s -= m.twoCostCount > 2 ? (m.twoCostCount - 2) * 16 : 0;
      s -= m.orphanCount * 54;
      s += m.multiLinkCount * 10;
      s += m.activeNonUniqueCount * 20;
      s += m.activeUniqueCount * 8;
      s += compStructureScore(m, {
        idealHighMin: 3,
        maxHighCost: 5,
        maxFiveCost: 3,
        targetHighCarryMin: 1,
        targetHighCarryMax: 2,
        preferSameDmg: true,
        dmgPref: damageFocus,
        rewardCoreSupport: 18,
      });
      s += focusPowerBonus(m, damageFocus, 0.25);
      // 五六阶段围绕 2C + 2坦 搭配羁绊
      if (m.highCostTankCount === 2) s += 16;
      s += m.core4ActiveTraitLinks * 9 + m.core4SupportUnits * 7;
      s += m.metaScore * 0.45;
      if (m.jazzBreakpoint >= 3) s += 62;
      else if (m.jazzBreakpoint >= 2) s += 44;
      s += m.jazzBonusPct * 7;
      if (m.collabBreakpoint >= 3) s += 20;
      s += balanceScore(m, 4, 2);
      s += weightedContinuity(units, lv8Set, 22, 6, 3);
      s -= easyUnlockPenalty(units);
      for (let i = 0; i < units.length; i++) {
        if (ctx.champHasMosher.get(units[i].id) && units[i].id !== SMEECH.id) s += 8;
      }
      return s;
    },
  });

  // 方案 B：3合奏补灵光版（若灵光未满20，优先高费合奏补满灵光）
  const lv9SmeechCollab = optimizeBoard({
    targetSize: 9,
    pool: latePoolWithPinned,
    lockedUnits: lv9Locked,
    ctx,
    collabIdSet,
    emblems,
    seed: baseSeed + 502,
    restarts: 7,
    scoreFn: (units, m) => {
      let s = sumCombatPower(units) * 0.7;
      s -= lowCostPenalty(units, 26, 10);
      s -= m.orphanCount * 48;
      s += m.activeNonUniqueCount * 16;
      s += m.activeUniqueCount * 12;
      s += compStructureScore(m, {
        idealHighMin: 3,
        maxHighCost: 5,
        maxFiveCost: 3,
        targetHighCarryMin: 1,
        targetHighCarryMax: 2,
        preferSameDmg: true,
        dmgPref: damageFocus,
        rewardCoreSupport: 16,
      });
      s += focusPowerBonus(m, damageFocus, 0.25);
      if (m.highCostTankCount === 2) s += 14;
      s += m.core4ActiveTraitLinks * 7 + m.core4SupportUnits * 5;
      s += m.metaScore * 0.35;
      if (m.collabBreakpoint >= 3) s += 160;
      else s += m.collabCount * 22;
      if (m.jazzBreakpoint >= 2) s += 45 + m.jazzBonusPct * 7;
      s += balanceScore(m, 4, 2);
      s += weightedContinuity(units, lv8Set, 20, 10, 3);
      s -= easyUnlockPenalty(units);
      return s;
    },
  });

  // 解耦：对比「9级高费实战版」，标记 9 级解锁阵中「买到史密奇即可卖掉的临时凑数牌」
  const lv9RealSet = new Set(lv9SmeechHighCap.units.map((u) => u.id));
  const tempUnlockCombat = lv9UnlockCombat.units.filter((u) => !lv9RealSet.has(u.id));
  const tempUnlockFast = lv9UnlockFast.units.filter((u) => !lv9RealSet.has(u.id));

  // ==================== 阶段 6：10人口「史密奇 + 娑娜」终极三方案 ====================
  const lv9SmeechHighSet = new Set(lv9SmeechHighCap.units.map((u) => u.id));
  const lv10Locked = mergeLocked([SMEECH, SONA], 6);

  // 方案 A（默认首位）：高费双7费九五版（史密奇+娑娜+2高费主坦+核心输出+联动挂件，高留存承接9级）
  const lv10HighCost = optimizeBoard({
    targetSize: 10,
    pool: latePoolWithPinned,
    lockedUnits: lv10Locked,
    ctx,
    collabIdSet,
    emblems,
    seed: baseSeed + 600,
    restarts: 10,
    scoreFn: (units, m) => {
      let s = sumCombatPower(units) * 0.75;
      s -= m.oneCostCount * 48;
      s -= m.twoCostCount > 2 ? (m.twoCostCount - 2) * 14 : 0;
      s -= m.orphanCount * 56;
      s += m.multiLinkCount * 10;
      s += m.activeNonUniqueCount * 20;
      s += m.activeUniqueCount * 8;
      s += compStructureScore(m, {
        idealHighMin: 4,
        maxHighCost: 6,
        maxFiveCost: 4,
        targetHighCarryMin: 1,
        targetHighCarryMax: 2,
        preferSameDmg: true,
        dmgPref: damageFocus,
        rewardCoreSupport: 16,
      });
      s += focusPowerBonus(m, damageFocus, 0.25);
      if (m.highCostTankCount === 2) s += 18;
      s += m.core4ActiveTraitLinks * 10 + m.core4SupportUnits * 7;
      s += m.metaScore * 0.45;
      if (m.jazzBreakpoint >= 3) s += 62;
      else if (m.jazzBreakpoint >= 2) s += 42;
      s += m.jazzBonusPct * 7;
      if (m.collabBreakpoint >= 3) s += 20;
      s += balanceScore(m, 4, 3);
      s += weightedContinuity(units, lv9SmeechHighSet, 28, 14, 3);
      s -= easyUnlockPenalty(units);
      for (let i = 0; i < units.length; i++) {
        if (units[i].id !== SMEECH.id && ctx.champHasMosher.get(units[i].id)) s += 8;
      }
      return s;
    },
  });

  // 方案 B：3合奏高费九五版（稳定开3合奏，其余格全上高费）
  const lv10Cap3 = optimizeBoard({
    targetSize: 10,
    pool: latePoolWithPinned,
    lockedUnits: lv10Locked,
    ctx,
    collabIdSet,
    emblems,
    seed: baseSeed + 601,
    restarts: 9,
    scoreFn: (units, m) => {
      let s = sumCombatPower(units) * 0.75;
      s -= lowCostPenalty(units, 26, 10);
      s -= m.orphanCount * 48;
      s += m.activeNonUniqueCount * 16;
      s += m.activeUniqueCount * 16;
      s += compStructureScore(m, {
        idealHighMin: 4,
        maxHighCost: 6,
        maxFiveCost: 4,
        targetHighCarryMin: 1,
        targetHighCarryMax: 2,
        preferSameDmg: true,
        dmgPref: damageFocus,
        rewardCoreSupport: 16,
      });
      s += focusPowerBonus(m, damageFocus, 0.25);
      if (m.highCostTankCount === 2) s += 14;
      s += m.core4ActiveTraitLinks * 7 + m.core4SupportUnits * 5;
      s += m.metaScore * 0.35;
      if (m.collabBreakpoint >= 3) s += 220;
      if (m.jazzBreakpoint >= 2) s += 42 + m.jazzBonusPct * 7;
      s += balanceScore(m, 4, 3);
      s += weightedContinuity(units, lv9SmeechHighSet, 22, 10, 3);
      s -= easyUnlockPenalty(units);
      return s;
    },
  });

  // 方案 C：5合奏满编版
  const lv10Cap5 = optimizeBoard({
    targetSize: 10,
    pool: latePoolWithPinned,
    lockedUnits: lv10Locked,
    ctx,
    collabIdSet,
    emblems,
    seed: baseSeed + 602,
    restarts: 7,
    scoreFn: (units, m) => {
      let s = sumCombatPower(units) * 0.9;
      s += m.activeNonUniqueCount * 16;
      s += m.activeUniqueCount * 14;
      s += m.metaScore * 0.25;
      s += focusPowerBonus(m, damageFocus, 0.35);
      s -= m.highCostUnpinnedMeleeCarryCount * 30;
      if (m.collabBreakpoint >= 5) s += 420;
      else s += m.collabCount * 55;
      if (m.jazzBreakpoint > 0) s += 40 + m.jazzBonusPct * 6;
      s += balanceScore(m, 3, 2);
      s += weightedContinuity(units, lv9SmeechHighSet, 12, 6, 3);
      return s;
    },
  });

  // 组装各阶段变体
  const lv8CollabVariant = makeVariant({
    key: 'lv8_collab',
    label: '3合奏叠灵光版',
    level: 8,
    badge: !inspirationDone ? `推荐·差${remainInsp}灵光` : `非单人 ${lv8Collab.evaluation.activeNonUniqueCount}/9`,
    description: '8级靠1-4费稳血并维持3合奏叠灵光（不依赖低概率5费），提前留齐史密奇解锁牌',
    units: lv8Collab.units,
    evaluation: lv8Collab.evaluation,
    score: lv8Collab.score,
    prevUnits: mid7.units,
    collabIdSet,
    pinnedCores,
    damageFocus,
    benchPrepUnits,
    keepOnBench: makeKeepOnBench({
      stageKey: 'lv8',
      level: 8,
      boardUnits: lv8Collab.units,
      evaluation: lv8Collab.evaluation,
      collabIdSet,
      pool: basePool,
      lv9UnlockFastUnits: benchPrepUnits,
      lv9SmeechUnits: lv9SmeechHighCap.units,
      inspirationDone,
    }),
    flexAlternatives: makeFlexAlternatives({
      stageKey: 'lv8',
      boardUnits: lv8Collab.units,
      evaluation: lv8Collab.evaluation,
      pool: lv8Pool,
      minCost: 3,
      maxCost: 4,
    }),
    rollAdvice: buildRollAdvice({
      stageKey: 'lv8',
      variantKey: 'lv8_collab',
      inspirationDone,
      inspirationCount,
      diagnosis,
    }),
    coachingTips: [
      '4阶段不要追低费3星！目标是稳住前排质量并存够上9级的经济（血量底线40+）。',
      benchPrepUnits.length > 0
        ? `备战席顺手留好 ${benchPrepUnits.length} 张【史密奇解锁牌】，上9瞬间即可凑出9非单人羁绊！`
        : '你的8人口阵容已与9级极速解锁版高度重合，上9只需补1张多羁绊卡！',
    ],
    economyTip: '4-2拉8人口，小D出1~2张2星前排或核心4费即可停手，全力攒钱准备4-7或5-1拉9。',
  });

  const lv8CombatVariant = makeVariant({
    key: 'lv8_combat',
    label: '纯战力锁血版（丢低费）',
    level: 8,
    badge: inspirationDone ? '灵光已满·默认' : '血差保命',
    description: '灵光已满20或血量告急时，果断丢弃低费合奏，靠高质量4费核心稳血冲9（不依赖5费）',
    units: lv8Combat.units,
    evaluation: lv8Combat.evaluation,
    score: lv8Combat.score,
    prevUnits: mid7.units,
    collabIdSet,
    pinnedCores,
    damageFocus,
    benchPrepUnits,
    keepOnBench: makeKeepOnBench({
      stageKey: 'lv8',
      level: 8,
      boardUnits: lv8Combat.units,
      evaluation: lv8Combat.evaluation,
      collabIdSet,
      pool: basePool,
      lv9UnlockFastUnits: benchPrepUnits,
      lv9SmeechUnits: lv9SmeechHighCap.units,
      inspirationDone,
    }),
    flexAlternatives: makeFlexAlternatives({
      stageKey: 'lv8',
      boardUnits: lv8Combat.units,
      evaluation: lv8Combat.evaluation,
      pool: lv8Pool,
      minCost: 3,
      maxCost: 4,
    }),
    rollAdvice: buildRollAdvice({
      stageKey: 'lv8',
      variantKey: 'lv8_combat',
      inspirationDone,
      inspirationCount,
      diagnosis,
    }),
    coachingTips: [
      inspirationDone
        ? '你已达成 20 灵光！不必再让低费合奏拖累战力，直接全上高费核心锁血冲9/10。'
        : '若本局合奏偏低费且4阶段被连入，切勿死磕3合奏，先用本方案锁血，上9/10再找机会补灵光。',
    ],
    economyTip: '4-2拉8 D 到前排2星止血即停手，保留20~30金吃利息上9。',
  });

  const lv8Pivot84ActiveTraits = new Set(
    lv8Pivot84.evaluation.traits.filter((t) => !t.isUnique).map((t) => t.name)
  );
  const lv8Pivot84BoardIds = new Set(lv8Pivot84.units.map((u) => u.id));
  const lv8Pivot84Keep: BenchKeepItem[] = [];
  // 1) 与当前 84 阵容有真实羁绊联动的 5 费升级位
  const linkedFiveCosts = latePool
    .filter(
      (c) =>
        c.cost === 5 &&
        !lv8Pivot84BoardIds.has(c.id) &&
        (isTankChampion(c) ||
          ((!getChampionDmgPref(c) || getChampionDmgPref(c) === damageFocus) &&
            !(isMeleeCarryChampion(c) && !collabIdSet.has(c.id)))) &&
        c.traits.some((t) => lv8Pivot84ActiveTraits.has(t))
    )
    .sort((a, b) => {
      const ma = a.traits.filter((t) => lv8Pivot84ActiveTraits.has(t)).length;
      const mb = b.traits.filter((t) => lv8Pivot84ActiveTraits.has(t)).length;
      return mb - ma || Number(b.isFrontline) - Number(a.isFrontline);
    })
    .slice(0, 4);
  for (const c of linkedFiveCosts) {
    const matched = c.traits.filter((t) => lv8Pivot84ActiveTraits.has(t));
    lv8Pivot84Keep.push({
      champion: c,
      tag: `上9联动·${matched[0]}`,
      reason: `若84锁血能上9，可直接补【${matched.join('/')}】联动提升战力`,
      priority: 'good',
    });
  }
  // 2) 核心 4 费追 2 星对子提醒（优先指定主 C）
  const pivotFourPriority = [...lv8Pivot84.units.filter((u) => u.cost === 4)].sort((a, b) => {
    if (pivotCarry && a.id === pivotCarry.id) return -1;
    if (pivotCarry && b.id === pivotCarry.id) return 1;
    return Number(isTankChampion(b)) - Number(isTankChampion(a));
  });
  for (const c of pivotFourPriority.slice(0, 2)) {
    lv8Pivot84Keep.push({
      champion: c,
      tag: pivotCarry && c.id === pivotCarry.id ? '指定主C对子' : '4费核心对子',
      reason: '迫降 84 胜负手！优先围绕主 C + 主坦找装备并 D 出 2 星稳吃前四',
      priority: 'must',
    });
  }

  const lv8Pivot84Variant = makeVariant({
    key: 'lv8_pivot_84',
    label: pivotCarry ? `迫降 84 · ${pivotCarry.name}主C` : '迫降 84 保分版',
    level: 8,
    badge: pivotCarry ? '指定主C·保分' : '血差/灵光不够',
    description: pivotCarry
      ? `围绕【${pivotCarry.name}】构筑迫降 84：1~2高费主坦 + 1~2同系主C，其余槽位用低/中费卡凑羁绊稳血吃分，上9再慢换5费`
      : '血量压力大或迟迟不来合奏时果断迫降：1~2高费主坦 + 1~2同类高费主C，其余低/中费卡围绕核心凑羁绊，看情况上9',
    units: lv8Pivot84.units,
    evaluation: lv8Pivot84.evaluation,
    score: lv8Pivot84.score,
    prevUnits: pivotCarry ? mid7NoCollab.units : mid7NoCollab.units,
    collabIdSet,
    pinnedCores,
    damageFocus,
    benchPrepUnits,
    boardMode: 'pivot84',
    keepOnBench: lv8Pivot84Keep.slice(0, 6),
    flexAlternatives: makeFlexAlternatives({
      stageKey: 'lv8',
      boardUnits: lv8Pivot84.units,
      evaluation: lv8Pivot84.evaluation,
      pool: lv8Pool84,
      minCost: 3,
      maxCost: 4,
    }),
    rollAdvice: {
      verdict: 'stabilize_roll',
      verdictLabel: pivotCarry
        ? `迫降 84（${pivotCarry.name}）· 4-2 D 到 10~20 金`
        : '迫降 84 · 4-2 直接 D 到 10~20 金',
      targetGold: '锁血前不贪 50 金',
      whenToRoll: [
        '3-5 没开出 3 合奏或 4-1 灵光 < 8 且血量 < 55：即使此时商店来了合奏也绝不要强转合奏！',
        pivotCarry
          ? `4-2 拉 8 后优先把【${pivotCarry.name}】和 1 张高费主坦 D 到 2 星找齐装备，其余用低/中费卡凑羁绊稳血。`
          : '4-2 拉 8 后优先确立 1~2 名高费主坦 + 1~2 名同类输出高费主 C 找齐装备，不要盲目全追高费！',
        '不强求 5 费卡（8级概率低），稳住前四后再视经济上 9 慢慢替换 5 费。',
      ],
      whenToHold: [
        '若 2 星主 C + 主坦成形后能连胜且血量稳住（>35），立刻停 D 存钱看情况拉 9 补上方联动 5 费！',
        '若容错仅剩 1~2 波，直接在 8 级 D 干找全员 2 星稳拿烂分。',
      ],
    },
    coachingTips: [
      '3-5 没开出 3 合奏或 4-1 灵光 < 8 且血量 < 55：即使此时商店来了合奏也绝不要强转合奏！直接围绕主 C 主坦（1~2 高费主坦 + 1~2 同类主 C）凑低/中费羁绊稳血吃分，有余力上 9 再慢慢换 5 费！',
      '4 阶段不要全上高费卡！全员高费既难追 2 星又缺羁绊，优先主 C + 主坦找装备、低中费挂件围绕核心做羁绊。',
      pivotCarry
        ? `当前已锁定【${pivotCarry.name}】作为嫖牌过渡主 C（${routeLabel}），上方可随时切换自然来牌的其他同系 4 费主 C（金克丝/霞/烬/阿狸/梅尔/悠米等）。`
        : '可在上方「嫖牌过渡核心」栏点击你本局前期白嫖到的 4 费主 C（如霞/金克丝/阿狸），一键重算围绕它的前期过渡与全部阶段路线！',
    ],
    economyTip: '4-2 果断 D 到 10~20 金锁血；锁不住 8 级 D 干，锁住了 5 阶段再上 9 慢慢把低费挂件升级为联动 5 费。',
  });

  const lv9SmeechHighVariant = makeVariant({
    key: 'lv9_smeech_highcap',
    label: '高费九五实战版',
    level: 9,
    badge: inspirationDone ? '默认·丢低费合奏' : '高费大于羁绊',
    description: '解锁史密奇后立刻卖掉凑数牌！不强求3合奏，以史密奇+爵士+4/5费高质战力锁血冲10',
    units: lv9SmeechHighCap.units,
    evaluation: lv9SmeechHighCap.evaluation,
    score: lv9SmeechHighCap.score,
    prevUnits: primaryLv8.units, // 与8级实战阵容对比，而非9级临时解锁阵
    collabIdSet,
    pinnedCores,
    damageFocus,
    keepOnBench: makeKeepOnBench({
      stageKey: 'lv9_smeech',
      level: 9,
      boardUnits: lv9SmeechHighCap.units,
      evaluation: lv9SmeechHighCap.evaluation,
      collabIdSet,
      pool: latePool,
      lv9UnlockFastUnits: [],
      lv9SmeechUnits: lv9SmeechHighCap.units,
      inspirationDone,
    }),
    flexAlternatives: makeFlexAlternatives({
      stageKey: 'lv9_smeech',
      boardUnits: lv9SmeechHighCap.units,
      evaluation: lv9SmeechHighCap.evaluation,
      pool: latePool,
      minCost: 3,
      maxCost: 5,
    }),
    rollAdvice: buildRollAdvice({
      stageKey: 'lv9_smeech',
      variantKey: 'lv9_smeech_highcap',
      inspirationDone,
      inspirationCount,
      diagnosis,
    }),
    coachingTips: [
      '换牌对照的是你的【8级实战主力】，刚刚凑9羁绊的工具牌可以直接卖掉换经济！',
      `后期单卡质量（2星4/5费）远大于多挂一个低费小羁绊，优先把肉装与【${routeLabel}】输出装给到高费核心。`,
      inspirationDone
        ? '灵光已满 20，安心稳血存钱冲 10 级直接迎接娑娜！'
        : `注意：灵光还差 ${remainInsp} 次，若还没攒满可切换隔壁【3合奏补灵光版】再叠几回合。`,
    ],
    economyTip: '史密奇锁血后立刻停D存钱，利用连胜和利息在 5-5 ~ 6-1 冲上10级。',
  });

  const lv9SmeechCollabVariant = makeVariant({
    key: 'lv9_smeech_collab',
    label: '3合奏补灵光版',
    level: 9,
    badge: !inspirationDone ? `推荐·差${remainInsp}灵光` : '保留3合奏',
    description: '灵光还未满20时过渡使用：优先选最高费合奏开3合奏补满灵光，其余全上高费核心',
    units: lv9SmeechCollab.units,
    evaluation: lv9SmeechCollab.evaluation,
    score: lv9SmeechCollab.score,
    prevUnits: primaryLv8.units,
    collabIdSet,
    pinnedCores,
    damageFocus,
    keepOnBench: makeKeepOnBench({
      stageKey: 'lv9_smeech',
      level: 9,
      boardUnits: lv9SmeechCollab.units,
      evaluation: lv9SmeechCollab.evaluation,
      collabIdSet,
      pool: latePool,
      lv9UnlockFastUnits: [],
      lv9SmeechUnits: lv9SmeechHighCap.units,
      inspirationDone,
    }),
    flexAlternatives: makeFlexAlternatives({
      stageKey: 'lv9_smeech',
      boardUnits: lv9SmeechCollab.units,
      evaluation: lv9SmeechCollab.evaluation,
      pool: latePool,
      minCost: 3,
      maxCost: 5,
    }),
    rollAdvice: buildRollAdvice({
      stageKey: 'lv9_smeech',
      variantKey: 'lv9_smeech_collab',
      inspirationDone,
      inspirationCount,
      diagnosis,
    }),
    coachingTips: [
      `当前每回合最多叠 ${lv9SmeechCollab.evaluation.inspirationsPerRound} 次灵光，满 20 后立刻切回【高费九五实战版】把低费合奏换掉！`,
      `前期按【${routeLabel}】路线做的输出装无缝继承给同系主C；史密奇固定带汲取剑/泰坦等战士装，不占用主C装备散件。`,
    ],
    economyTip: '边叠灵光边存钱上10级，若血量跌破30则在9级D出2星史密奇和2星前排吃分。',
  });

  const lv10Variants: StageVariant[] = [
    makeVariant({
      key: 'cap_highcost',
      label: '高费双7费九五版',
      level: 10,
      badge: '默认·高费大于羁绊',
      description: '不强塞1-2费低费合奏或凑羁绊卡！以史密奇+娑娜+顶配4/5费单卡构筑最强实战上限',
      units: lv10HighCost.units,
      evaluation: lv10HighCost.evaluation,
      score: lv10HighCost.score,
      prevUnits: lv9SmeechHighCap.units,
      collabIdSet,
      pinnedCores,
      damageFocus,
      keepOnBench: makeKeepOnBench({
        stageKey: 'lv10_cap',
        level: 10,
        boardUnits: lv10HighCost.units,
        evaluation: lv10HighCost.evaluation,
        collabIdSet,
        pool: latePool,
        lv9UnlockFastUnits: [],
        lv9SmeechUnits: lv9SmeechHighCap.units,
        inspirationDone: true,
      }),
      flexAlternatives: makeFlexAlternatives({
        stageKey: 'lv10_cap',
        boardUnits: lv10HighCost.units,
        evaluation: lv10HighCost.evaluation,
        pool: latePool,
        minCost: 4,
        maxCost: 5,
      }),
      rollAdvice: buildRollAdvice({
        stageKey: 'lv10_cap',
        variantKey: 'cap_highcost',
        inspirationDone: true,
        inspirationCount,
        diagnosis,
      }),
      coachingTips: [
        '10级实战原则：单卡高费质量（2星5费/4费）远大于多挂一个低费羁绊！哪张5费先2星直接上。',
        '娑娜放后排最安全角落，蓝霸服/帽子/大天使优先给满，每3秒全屏音波与护盾。',
        lv10HighCost.evaluation.sonaProducerSuggestions[0]
          ? `娑娜【音乐总监】最佳客串：${lv10HighCost.evaluation.sonaProducerSuggestions[0].traitName}（${lv10HighCost.evaluation.sonaProducerSuggestions[0].reason}）`
          : '娑娜仅可从【心之钢 / K/DA / 五杀乐队 / 真实伤害 / 离子火花】5支乐队中选择客串。',
      ],
      economyTip: '5-5 左右上10大搜，优先2星娑娜与2星前排坦克，1星琴女即具极强控场能力。',
    }),
    makeVariant({
      key: 'cap_3collab',
      label: '3合奏高费九五版',
      level: 10,
      badge: '双攻加成',
      description: '娑娜+2名本局最高费合奏弈子开3合奏，其余7格尽量选高费前排与强力5费',
      units: lv10Cap3.units,
      evaluation: lv10Cap3.evaluation,
      score: lv10Cap3.score,
      prevUnits: lv9SmeechHighCap.units,
      collabIdSet,
      pinnedCores,
      damageFocus,
      keepOnBench: makeKeepOnBench({
        stageKey: 'lv10_cap',
        level: 10,
        boardUnits: lv10Cap3.units,
        evaluation: lv10Cap3.evaluation,
        collabIdSet,
        pool: latePool,
        lv9UnlockFastUnits: [],
        lv9SmeechUnits: lv9SmeechHighCap.units,
        inspirationDone: true,
      }),
      flexAlternatives: makeFlexAlternatives({
        stageKey: 'lv10_cap',
        boardUnits: lv10Cap3.units,
        evaluation: lv10Cap3.evaluation,
        pool: latePool,
        minCost: 4,
        maxCost: 5,
      }),
      rollAdvice: buildRollAdvice({
        stageKey: 'lv10_cap',
        variantKey: 'cap_3collab',
        inspirationDone: true,
        inspirationCount,
        diagnosis,
      }),
      coachingTips: [
        '只有当你的合奏池本身含 4/5 费高质量卡（或低费已追3星）时，才推荐保留3合奏。',
        '否则优先用左侧默认【高费双7费九五版】，战力更扎实。',
      ],
      economyTip: '10级全力提升全员2星，不再贪利息。',
    }),
  ];

  if (uniqueCollabIds.length >= 4) {
    lv10Variants.push(
      makeVariant({
        key: 'cap_5collab',
        label: '5合奏满编版',
        level: 10,
        badge: '娱乐/高星局',
        description: '拉满5合奏（22%双攻加成+持续灵光掉落），适合合奏弈子本身星级很高的局',
        units: lv10Cap5.units,
        evaluation: lv10Cap5.evaluation,
        score: lv10Cap5.score,
        prevUnits: lv9SmeechHighCap.units,
        collabIdSet,
        pinnedCores,
        damageFocus,
        keepOnBench: makeKeepOnBench({
          stageKey: 'lv10_cap',
          level: 10,
          boardUnits: lv10Cap5.units,
          evaluation: lv10Cap5.evaluation,
          collabIdSet,
          pool: latePool,
          lv9UnlockFastUnits: [],
          lv9SmeechUnits: lv9SmeechHighCap.units,
          inspirationDone: true,
        }),
        flexAlternatives: makeFlexAlternatives({
          stageKey: 'lv10_cap',
          boardUnits: lv10Cap5.units,
          evaluation: lv10Cap5.evaluation,
          pool: latePool,
          minCost: 3,
          maxCost: 5,
        }),
        rollAdvice: buildRollAdvice({
          stageKey: 'lv10_cap',
          variantKey: 'cap_5collab',
          inspirationDone: true,
          inspirationCount,
          diagnosis,
        }),
        coachingTips: [
          '5合奏提供高额双攻加成，娑娜与所有合奏输出位伤害显著飙升。',
          '若低费合奏大多只有 1~2 星，切勿硬凑 5 合奏，切回高费九五版更强。',
        ],
        economyTip: '由于合奏持续产出免费合奏牌，可顺势追3星核心合奏弈子扩大上限。',
      })
    );
  }

  const stages: StagePlan[] = [
    {
      key: 'early',
      title: '前期过渡',
      shortTitle: '前期 4-5',
      roundHint: '2-1 ~ 2-6',
      targetLevel: 4,
      subtitle: '稳血连胜 + 尽量开3合奏启动灵光一闪',
      variants: [
        makeVariant({
          key: 'early_4',
          label: '4人口（2-1）',
          level: 4,
          badge: early4.evaluation.collabBreakpoint >= 3 ? '3合奏启动' : '强力打工',
          description: '利用1-2费强势前排搭配本局低费合奏平滑开局',
          units: early4.units,
          evaluation: early4.evaluation,
          score: early4.score,
          prevUnits: [],
          collabIdSet,
          pinnedCores,
          damageFocus,
          keepOnBench: makeKeepOnBench({
            stageKey: 'early',
            level: 4,
            boardUnits: early4.units,
            evaluation: early4.evaluation,
            collabIdSet,
            pool: early5Pool,
            nextStageUnits: early5.units,
            lv9UnlockFastUnits: benchPrepUnits,
            lv9SmeechUnits: lv9SmeechHighCap.units,
            inspirationDone,
          }),
          flexAlternatives: makeFlexAlternatives({
            stageKey: 'early',
            boardUnits: early4.units,
            evaluation: early4.evaluation,
            pool: early4Pool,
            minCost: 1,
            maxCost: 2,
          }),
          rollAdvice: buildRollAdvice({
            stageKey: 'early',
            variantKey: 'early_4',
            inspirationDone,
            inspirationCount,
            diagnosis,
          }),
          coachingTips: [
            early4.evaluation.collabBreakpoint >= 3
              ? '恭喜！4人口直接激活3合奏，从2阶段就开始稳定叠灵光一闪并白嫖免费牌！'
              : `当前低费合奏仅 ${early4.evaluation.collabCount} 个，切勿硬留弱卡掉血，优先保证2星前排打连胜。`,
            `${pivotRouteTip}。优先合成${routeItemHint}，后续所有阶段无缝继承；琴女启动装可先给同系打工仔。`,
          ],
          economyTip: '2-1拉4人口，优先走连胜；经济海克斯（升级咯/利滚利/清晰头脑）必拿。',
        }),
        makeVariant({
          key: 'early_5',
          label: '5人口（2-5）',
          level: 5,
          badge: early5.evaluation.collabBreakpoint >= 3 ? '3合奏稳叠' : undefined,
          description: '补充3费优质枢纽卡，稳固前排厚度并开始存钱吃利息',
          units: early5.units,
          evaluation: early5.evaluation,
          score: early5.score,
          prevUnits: early4.units,
          collabIdSet,
          pinnedCores,
          damageFocus,
          keepOnBench: makeKeepOnBench({
            stageKey: 'early',
            level: 5,
            boardUnits: early5.units,
            evaluation: early5.evaluation,
            collabIdSet,
            pool: early5Pool,
            nextStageUnits: mid6.units,
            lv9UnlockFastUnits: benchPrepUnits,
            lv9SmeechUnits: lv9SmeechHighCap.units,
            inspirationDone,
          }),
          flexAlternatives: makeFlexAlternatives({
            stageKey: 'early',
            boardUnits: early5.units,
            evaluation: early5.evaluation,
            pool: early5Pool,
            minCost: 1,
            maxCost: 3,
          }),
          rollAdvice: buildRollAdvice({
            stageKey: 'early',
            variantKey: 'early_5',
            inspirationDone,
            inspirationCount,
            diagnosis,
          }),
          coachingTips: [
            `${pivotRouteTip}；前中期不要把物理/法系输出装混做，否则后期只能跨系硬转。`,
            '5人口尽量把前排顶到2-3人，保证合奏弈子存活时间，触发更多次8下伤害灵光；遇到爵士乐单卡（卢锡安/巴德/加里奥）可顺手留备战席。',
          ],
          economyTip: '2-5拉5人口，选秀优先抢眼泪/大棒/水滴/狂徒配件。',
        }),
      ],
    },
    {
      key: 'mid',
      title: '中期稳血叠灵光',
      shortTitle: '中期 6-7',
      roundHint: '3-1 ~ 3-7',
      targetLevel: 6,
      subtitle: '稳定3合奏叠灵光，3-2/3-5 视对子情况判断小 D 保连胜',
      variants: [
        makeVariant({
          key: 'mid_6',
          label: '6人口（3-2）',
          level: 6,
          badge: mid6.evaluation.jazzActive ? '含2爵士' : undefined,
          description: '稳定激活3合奏与实用小羁绊，中期不掉血稳上7',
          units: mid6.units,
          evaluation: mid6.evaluation,
          score: mid6.score,
          prevUnits: early5.units,
          collabIdSet,
          pinnedCores,
          damageFocus,
          keepOnBench: makeKeepOnBench({
            stageKey: 'mid',
            level: 6,
            boardUnits: mid6.units,
            evaluation: mid6.evaluation,
            collabIdSet,
            pool: mid6Pool,
            nextStageUnits: mid7.units,
            lv9UnlockFastUnits: benchPrepUnits,
            lv9SmeechUnits: lv9SmeechHighCap.units,
            inspirationDone,
          }),
          flexAlternatives: makeFlexAlternatives({
            stageKey: 'mid',
            boardUnits: mid6.units,
            evaluation: mid6.evaluation,
            pool: mid6Pool,
            minCost: 2,
            maxCost: 3,
          }),
          rollAdvice: buildRollAdvice({
            stageKey: 'mid',
            variantKey: 'mid_6',
            inspirationDone,
            inspirationCount,
            diagnosis,
          }),
          coachingTips: [
            mid6.evaluation.collabBreakpoint >= 3
              ? `当前每回合最高可叠 ${mid6.evaluation.inspirationsPerRound} 次灵光一闪，记得在顶部进度条点击记录！`
              : '6人口是凑齐3合奏的关键节点，如仍差1张且经济允许可轻搜1~2次。',
            `主坦装备（狂徒/石像鬼/龙牙）尽快合成；输出装只做【${routeLabel}】系（${routeItemHint}），保证中期主C与终局同类型。`,
          ],
          economyTip: '3-2拉6人口，尽量维持50金利息，只有连胜且对子多才考虑小 D 2~3 次。',
        }),
        makeVariant({
          key: 'mid_7',
          label: '7人口（3-5/4-1）',
          level: 7,
          badge: mid7.evaluation.collabBreakpoint >= 3 ? `叠${mid7.evaluation.inspirationsPerRound}/回合` : undefined,
          description: '补入关键4费或3羁绊枢纽卡，为4阶段上8/9做准备',
          units: mid7.units,
          evaluation: mid7.evaluation,
          score: mid7.score,
          prevUnits: mid6.units,
          collabIdSet,
          pinnedCores,
          damageFocus,
          keepOnBench: makeKeepOnBench({
            stageKey: 'mid',
            level: 7,
            boardUnits: mid7.units,
            evaluation: mid7.evaluation,
            collabIdSet,
            pool: mid7Pool,
            nextStageUnits: primaryLv8.units,
            lv9UnlockFastUnits: benchPrepUnits,
            lv9SmeechUnits: lv9SmeechHighCap.units,
            inspirationDone,
          }),
          flexAlternatives: makeFlexAlternatives({
            stageKey: 'mid',
            boardUnits: mid7.units,
            evaluation: mid7.evaluation,
            pool: mid7Pool,
            minCost: 2,
            maxCost: 4,
          }),
          rollAdvice: buildRollAdvice({
            stageKey: 'mid',
            variantKey: 'mid_7',
            inspirationDone,
            inspirationCount,
            diagnosis,
          }),
          coachingTips: [
            '7级起大部分4费解锁条件开始计数（如拉露恩/金克丝/扎克），可顺手完成低难度解锁。',
            '留意备战席顺带留1张【心之钢】或【梅尔】，9级凑9羁绊解锁史密奇非常关键。',
          ],
          economyTip: '3-5或4-1拉7人口，血量健康(>65)直接存钱冲8级。',
        }),
        makeVariant({
          key: 'mid_7_no_collab',
          label: '7人口·没来合奏保血版',
          level: 7,
          badge: '合奏没来/准备迫降',
          description: '迟迟不来合奏时的止损方案：彻底放弃等合奏，用扎实前排+主C保血，4-2平滑转「迫降84」',
          units: mid7NoCollab.units,
          evaluation: mid7NoCollab.evaluation,
          score: mid7NoCollab.score,
          prevUnits: mid6.units,
          collabIdSet,
          pinnedCores,
          damageFocus,
          boardMode: 'pivot84',
          keepOnBench: makeKeepOnBench({
            stageKey: 'mid',
            level: 7,
            boardUnits: mid7NoCollab.units,
            evaluation: mid7NoCollab.evaluation,
            collabIdSet,
            pool: mid7Pool,
            nextStageUnits: lv8Pivot84.units,
            lv9UnlockFastUnits: benchPrepUnits,
            lv9SmeechUnits: lv9SmeechHighCap.units,
            inspirationDone: true,
          }),
          flexAlternatives: makeFlexAlternatives({
            stageKey: 'mid',
            boardUnits: mid7NoCollab.units,
            evaluation: mid7NoCollab.evaluation,
            pool: mid7Pool,
            minCost: 2,
            maxCost: 4,
          }),
          rollAdvice: {
            verdict: 'light_roll',
            verdictLabel: '止损保血 · 必要时轻 D 止血',
            targetGold: '底线留 30 金冲 8',
            whenToRoll: [
              '3-5 仍未开出 3 合奏且血量 < 60：别再硬等合奏！可小 D 1~2 下合出 2 星前排打工仔止血。',
              '优先给自然白嫖到的 4 费主 C/主坦挂装备，为 4-2 迫降 84 提前铺路。',
            ],
            whenToHold: [
              '场面质量够稳（血量 > 65）直接忍住不 D，4-2 拉 8 大 D 确立主 C 主坦！',
            ],
          },
          coachingTips: [
            '如果 3-5 仍未开出 3 合奏或血量已低于 60，千万不要再死等合奏！此时就算后续来了合奏也叠不满 20 灵光、活不到 10 级，直接用最强打工保血，4-2 拉 8 走「迫降 84 保分版」！',
            '记住：合奏只是上限路线，活下去吃到分才是上分王道。',
          ],
          economyTip: '放弃幻想、稳住血线，把每一块钱留给 4-2 拉 8 D 2星主 C 主坦。',
        }),
      ],
    },
    {
      key: 'lv8',
      title: '8级锁血与留牌',
      shortTitle: '8级留牌',
      roundHint: '4-1 ~ 4-5',
      targetLevel: 8,
      subtitle: inspirationDone
        ? '灵光已满 20！自动优先纯战力高费锁血（丢低费合奏）'
        : '4-2 视血量小 D 锁血 + 提前留齐 9 级史密奇凑数牌',
      variants: inspirationDone
        ? [lv8CombatVariant, lv8Pivot84Variant, lv8CollabVariant]
        : [lv8CollabVariant, lv8Pivot84Variant, lv8CombatVariant],
    },
    {
      key: 'lv9_unlock',
      title: '9级解锁史密奇',
      shortTitle: '9级解锁',
      roundHint: '4-7 / 5-1',
      targetLevel: 9,
      subtitle: '临时凑齐 ≥9 非单人羁绊工具阵，买到史密奇后立刻换回主力',
      variants: [
        makeVariant({
          key: 'lv9_unlock_combat',
          label: '战力解锁版',
          level: 9,
          badge: `${lv9UnlockCombat.evaluation.activeNonUniqueCount} 非单人·临时阵`,
          description: '临时凑9羁绊兼顾一定前排质量；买到史密奇后可立刻卖掉标出的临时凑数牌',
          units: lv9UnlockCombat.units,
          evaluation: lv9UnlockCombat.evaluation,
          score: lv9UnlockCombat.score,
          prevUnits: primaryLv8.units,
          collabIdSet,
          pinnedCores,
          damageFocus,
          temporaryUnlockUnits: tempUnlockCombat,
          keepOnBench: makeKeepOnBench({
            stageKey: 'lv9_unlock',
            level: 9,
            boardUnits: lv9UnlockCombat.units,
            evaluation: lv9UnlockCombat.evaluation,
            collabIdSet,
            pool: basePool,
            lv9UnlockFastUnits: benchPrepUnits,
            lv9SmeechUnits: lv9SmeechHighCap.units,
            inspirationDone,
          }),
          flexAlternatives: makeFlexAlternatives({
            stageKey: 'lv9_unlock',
            boardUnits: lv9UnlockCombat.units,
            evaluation: lv9UnlockCombat.evaluation,
            pool: basePool,
            minCost: 1,
            maxCost: 4,
          }),
          rollAdvice: buildRollAdvice({
            stageKey: 'lv9_unlock',
            variantKey: 'lv9_unlock_combat',
            inspirationDone,
            inspirationCount,
            diagnosis,
          }),
          coachingTips: [
            `已严格满足 ${lv9UnlockCombat.evaluation.activeNonUniqueCount} / 9 个非单人羁绊（解锁工具阵与实战主力已解耦）！`,
            '达成瞬间刷新买到【史密奇】后，立刻切换至下一阶段「史密奇冲10」，不要一直用凑数卡打架。',
          ],
          economyTip: '拉9后务必保留至少 7 金币以上（+刷新费），确保解锁后能直接拿下史密奇。',
        }),
        makeVariant({
          key: 'lv9_unlock_fast',
          label: '极速野怪切换版',
          level: 9,
          badge: `${lv9UnlockFast.evaluation.activeNonUniqueCount} 非单人·零解锁`,
          description: '最大化保留8级阵容、零需解锁弈子，适合在 4-7 野怪回合瞬间切换白嫖解锁',
          units: lv9UnlockFast.units,
          evaluation: lv9UnlockFast.evaluation,
          score: lv9UnlockFast.score,
          prevUnits: primaryLv8.units,
          collabIdSet,
          pinnedCores,
          damageFocus,
          temporaryUnlockUnits: tempUnlockFast,
          keepOnBench: makeKeepOnBench({
            stageKey: 'lv9_unlock',
            level: 9,
            boardUnits: lv9UnlockFast.units,
            evaluation: lv9UnlockFast.evaluation,
            collabIdSet,
            pool: basePool,
            lv9UnlockFastUnits: benchPrepUnits,
            lv9SmeechUnits: lv9SmeechHighCap.units,
            inspirationDone,
          }),
          flexAlternatives: makeFlexAlternatives({
            stageKey: 'lv9_unlock',
            boardUnits: lv9UnlockFast.units,
            evaluation: lv9UnlockFast.evaluation,
            pool: noUnlockPool,
            minCost: 1,
            maxCost: 4,
          }),
          rollAdvice: buildRollAdvice({
            stageKey: 'lv9_unlock',
            variantKey: 'lv9_unlock_fast',
            inspirationDone,
            inspirationCount,
            diagnosis,
          }),
          coachingTips: [
            '操作口诀：4-7 野怪回合换上凑数牌 → 亮起9个非单人羁绊 → 刷新买史密奇 → 马上换回高费主力！',
            '此方案不包含任何需要任务解锁的弈子，只要商店刷到即可直接使用。',
          ],
          economyTip: '此方案换牌成本最低，适合经济紧张但急需史密奇锁血的局。',
        }),
      ],
    },
    {
      key: 'lv9_smeech',
      title: '9级史密奇冲10',
      shortTitle: '史密奇冲10',
      roundHint: '5-1 ~ 5-5',
      targetLevel: 9,
      subtitle: inspirationDone
        ? '灵光已满 20：已自动切换为【高费九五实战版】，丢掉低费合奏'
        : `灵光还差 ${remainInsp} 次：可按需切到【3合奏补灵光版】再叠几回合`,
      variants: inspirationDone
        ? [lv9SmeechHighVariant, lv9SmeechCollabVariant]
        : [lv9SmeechCollabVariant, lv9SmeechHighVariant],
    },
    {
      key: 'lv10_cap',
      title: '10级合奏107大成',
      shortTitle: '10级大成',
      roundHint: '5-5 / 6-1+',
      targetLevel: 10,
      subtitle: '默认【高费双7费九五版】（高费卡质量大于低费羁绊数）',
      variants: lv10Variants,
    },
  ];

  const computeMs = Math.round(performance.now() - start);
  return { diagnosis, stages, computeMs };
}
