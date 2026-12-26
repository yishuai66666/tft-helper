import { SONA, TRAIT_BY_NAME } from '../data/dataset';
import type {
  BoardEvaluation,
  Champion,
  EmblemMap,
  SonaProducerSuggestion,
  TraitStatus,
} from './types';

export const COLLAB_TRAIT_NAME = '合奏';
export const JAZZ_TRAIT_NAME = '爵士乐';

/**
 * 娑娜【音乐总监】官方严格限定仅可从以下 5 支乐队中选择 1 支客串
 * （来源：MetaTFT S19 extras.payloads / traitTooltips & 腾讯官网 race.js）
 */
export const SONA_PRODUCER_BANDS = [
  '心之钢',
  'K/DA',
  '五杀乐队',
  '真实伤害',
  '离子火花',
] as const;

/**
 * 获取弈子在本局的实际羁绊列表：若在合奏池中或为娑娜，自动附加「合奏」
 */
export function getEffectiveTraits(
  champion: Champion,
  collabIdSet: ReadonlySet<string>
): string[] {
  const base = champion.traits;
  if (
    (champion.id === SONA.id || collabIdSet.has(champion.id)) &&
    !base.includes(COLLAB_TRAIT_NAME)
  ) {
    return [...base, COLLAB_TRAIT_NAME];
  }
  return base;
}

function getTier(
  isUnique: boolean,
  breakpoints: number[],
  activeIdx: number
): TraitStatus['tier'] {
  if (activeIdx < 0) return 'inactive';
  if (isUnique) return 'unique';
  const max = breakpoints.length;
  if (max === 1) return 'gold';
  if (max === 2) return activeIdx === 0 ? 'silver' : 'gold';
  if (activeIdx === 0) return 'bronze';
  if (activeIdx === max - 1) {
    return breakpoints[activeIdx] >= 7 ? 'prismatic' : 'gold';
  }
  if (activeIdx === 1) return 'silver';
  return 'gold';
}

const TIER_ORDER: Record<TraitStatus['tier'], number> = {
  prismatic: 5,
  gold: 4,
  silver: 3,
  bronze: 2,
  unique: 1,
  inactive: 0,
};

/**
 * 评估一组上场弈子的全部羁绊、史密奇9羁绊进度、爵士乐增益、灵光一闪速度与娑娜客串推荐
 */
export function evaluateBoard(
  units: Champion[],
  collabIdSet: ReadonlySet<string>,
  emblems: EmblemMap = {}
): BoardEvaluation {
  const counts = new Map<string, number>();

  // 按弈子名去重，防止意外重复计入
  const seenUnits = new Set<string>();
  let frontlineCount = 0;
  let backlineCount = 0;
  let totalCost = 0;
  let hasSona = false;

  for (const unit of units) {
    if (seenUnits.has(unit.id)) continue;
    seenUnits.add(unit.id);
    if (unit.isFrontline) frontlineCount++;
    else backlineCount++;
    totalCost += unit.cost;
    if (unit.id === SONA.id) hasSona = true;

    for (const tName of getEffectiveTraits(unit, collabIdSet)) {
      counts.set(tName, (counts.get(tName) || 0) + 1);
    }
  }

  // 合入用户填写的纹章（仅限非单人且非合奏）
  for (const [tName, qty] of Object.entries(emblems)) {
    if (qty > 0 && tName !== COLLAB_TRAIT_NAME && TRAIT_BY_NAME.has(tName)) {
      counts.set(tName, (counts.get(tName) || 0) + qty);
    }
  }

  const statuses: TraitStatus[] = [];
  let activeNonUniqueCount = 0;
  let activeUniqueCount = 0;

  for (const [name, effectiveCount] of counts.entries()) {
    const trait = TRAIT_BY_NAME.get(name);
    if (!trait) continue;
    const emblemCount = emblems[name] || 0;
    const count = Math.max(0, effectiveCount - emblemCount);
    const bps = trait.breakpoints;

    let activeIdx = -1;
    for (let i = 0; i < bps.length; i++) {
      if (effectiveCount >= bps[i]) activeIdx = i;
      else break;
    }

    const active = activeIdx >= 0;
    const currentBreakpoint = active ? bps[activeIdx] : 0;
    const nextBreakpoint =
      activeIdx + 1 < bps.length ? bps[activeIdx + 1] : null;

    if (active) {
      if (trait.isUnique) activeUniqueCount++;
      else activeNonUniqueCount++;
    }

    statuses.push({
      name,
      trait,
      count,
      effectiveCount,
      emblemCount,
      active,
      currentBreakpoint,
      nextBreakpoint,
      tier: getTier(trait.isUnique, bps, activeIdx),
      isUnique: trait.isUnique,
      isCollab: name === COLLAB_TRAIT_NAME,
    });
  }

  statuses.sort((a, b) => {
    if (a.isCollab !== b.isCollab) return a.isCollab ? -1 : 1;
    if (a.active !== b.active) return a.active ? -1 : 1;
    if (TIER_ORDER[b.tier] !== TIER_ORDER[a.tier]) {
      return TIER_ORDER[b.tier] - TIER_ORDER[a.tier];
    }
    if (b.effectiveCount !== a.effectiveCount) {
      return b.effectiveCount - a.effectiveCount;
    }
    return a.name.localeCompare(b.name, 'zh-CN');
  });

  const jazzStatus = statuses.find((s) => s.name === JAZZ_TRAIT_NAME);
  const jazzActive = Boolean(jazzStatus?.active);
  const jazzBreakpoint = jazzStatus?.currentBreakpoint || 0;
  const jazzPerTrait =
    jazzBreakpoint >= 4 ? 2.25 : jazzBreakpoint >= 3 ? 1.5 : jazzBreakpoint >= 2 ? 1 : 0;
  const jazzBonusPct = Number((jazzPerTrait * activeNonUniqueCount).toFixed(1));

  const collabStatus = statuses.find((s) => s.name === COLLAB_TRAIT_NAME);
  const collabCount = collabStatus?.effectiveCount || 0;
  const collabBreakpoint = collabStatus?.currentBreakpoint || 0;
  // 每回合每个合奏弈子最多触发1次灵光一闪；仅激活3/5合奏时才计入
  const inspirationsPerRound = collabBreakpoint >= 3 ? collabCount : 0;

  // 若场上有娑娜，严格仅从官方可客串的 5 支乐队中计算推荐
  const sonaProducerSuggestions: SonaProducerSuggestion[] = [];
  if (hasSona) {
    const scored: { score: number; item: Omit<SonaProducerSuggestion, 'isTopPick'> }[] = [];

    for (const bandName of SONA_PRODUCER_BANDS) {
      const t = TRAIT_BY_NAME.get(bandName);
      if (!t) continue;
      const cur = counts.get(bandName) || 0;
      const next = cur + 1;
      let curBp = 0;
      let nextBp = 0;
      for (const bp of t.breakpoints) {
        if (cur >= bp) curBp = bp;
        if (next >= bp) nextBp = bp;
      }

      if (nextBp > curBp) {
        const isActivate = curBp === 0;
        const addsJazzTrait = isActivate;
        let score = 0;
        let reason = '';

        if (bandName === '心之钢') {
          if (isActivate) {
            // 0 -> 1 心之钢：唯一单卡即激活的非单人乐队，+1 爵士羁绊 + 全队 5% 治疗/护盾
            score = 80;
            reason = '单卡直开1心之钢：全队+5%治疗/护盾，且额外+1非单人羁绊增幅爵士乐';
          } else {
            // 2->3 / 4->5 / 6->7 心之钢
            score = nextBp >= 5 ? 115 : 105;
            reason = `升档至 ${nextBp} 心之钢，同时提供娑娜专属全队+5%治疗/护盾光环`;
          }
        } else if (bandName === 'K/DA') {
          score = nextBp >= 5 ? 118 : 108;
          reason = `${isActivate ? '激活' : '升档'} ${nextBp} K/DA，高星新歌强化团队，极契合法系回蓝娑娜`;
        } else if (bandName === '五杀乐队') {
          score = nextBp >= 5 ? 116 : 102;
          reason = `${isActivate ? '激活' : '升档'} ${nextBp} 五杀乐队，获得残暴武器与残血斩杀召唤恶鬼`;
        } else if (bandName === '真实伤害') {
          score = nextBp >= 5 ? 114 : 96;
          reason = `${isActivate ? '激活' : '升档'} ${nextBp} 真实伤害，提升真伤穿透并强化A/B面收益`;
        } else if (bandName === '离子火花') {
          score = nextBp >= 5 ? 112 : 94;
          reason = `${isActivate ? '激活' : '升档'} ${nextBp} 离子火花，提升生命值且每4秒粉丝送礼物助威`;
        }

        scored.push({
          score,
          item: {
            traitName: bandName,
            currentCount: cur,
            newCount: next,
            effect: isActivate ? 'activate' : 'upgrade',
            fromBreakpoint: curBp,
            toBreakpoint: nextBp,
            reason,
            addsJazzTrait,
          },
        });
      } else if (bandName === '心之钢') {
        // 已有 1+ 心之钢且未升档：依然立刻给全队叠加娑娜专属 +5% 治疗量/护盾值光环！
        scored.push({
          score: 60,
          item: {
            traitName: bandName,
            currentCount: cur,
            newCount: next,
            effect: 'aura',
            fromBreakpoint: curBp,
            toBreakpoint: curBp,
            reason: '泛用保底首选：无需凑3人口，立刻为全队叠加+5%治疗量/护盾值',
            addsJazzTrait: false,
          },
        });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    for (let i = 0; i < scored.length; i++) {
      sonaProducerSuggestions.push({
        ...scored[i].item,
        isTopPick: i === 0,
      });
    }
  }

  return {
    traits: statuses,
    activeNonUniqueCount,
    activeUniqueCount,
    totalActiveCount: activeNonUniqueCount + activeUniqueCount,
    jazzActive,
    jazzBreakpoint,
    jazzBonusPct,
    collabCount,
    collabBreakpoint,
    inspirationsPerRound,
    frontlineCount,
    backlineCount,
    totalCost,
    smeechUnlockReady: activeNonUniqueCount >= 9,
    sonaProducerSuggestions: sonaProducerSuggestions.slice(0, 4),
  };
}

export function isAkaliVariant(champion: Champion): boolean {
  return champion.name === '阿卡丽' || champion.name === '阿卡丽（真实伤害）';
}
