import { describe, expect, it } from 'vitest';
import {
  BARON,
  CHAMPION_BY_NAME,
  CHAMPIONS,
  NON_UNIQUE_TRAITS,
  PLAYABLE_COLLAB_CANDIDATES,
  SMEECH,
  SONA,
  UNIQUE_TRAITS,
} from '../data/dataset';
import { DEFAULT_META_STATS } from '../data/metaStatsService';
import { COLLAB_PRESETS, PIVOT_84_CARRIES, UNLOCK_CONDITIONS } from '../data/s19Meta';
import { generateMatchPlan } from './optimizer';
import { evaluateBoard, SONA_PRODUCER_BANDS } from './traits';
import { isMeleeCarryChampion } from './damageUtils';
import { parsePersistedPlannerState } from '../data/plannerStorage';

function seededShuffle<T>(arr: T[], seed: number): T[] {
  const out = [...arr];
  let s = seed >>> 0;
  for (let i = out.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

describe('S19 Dataset & Trait Engine', () => {
  it('loads exact S19 roster and unique/non-unique trait split', () => {
    expect(CHAMPIONS.length).toBe(94);
    expect(NON_UNIQUE_TRAITS.length).toBe(28);
    expect(UNIQUE_TRAITS.length).toBe(21);
    expect(SMEECH).toBeDefined();
    expect(SONA).toBeDefined();
    expect(BARON).toBeDefined();
  });

  it('excludes unique traits from activeNonUniqueCount and counts Heartsteel/R&B/Collab/Emblems', () => {
    const mundo = CHAMPION_BY_NAME.get('蒙多医生')!; // 唱片大亨(unique) / 经纪人(2)
    const garen = CHAMPION_BY_NAME.get('盖伦')!; // 合成器浪潮(unique) / 编舞师(2)
    const mel = CHAMPION_BY_NAME.get('梅尔')!; // R&B(1, non-unique) / 法师(2)
    const kayn = CHAMPION_BY_NAME.get('凯隐')!; // 心之钢(1, non-unique) / 舞者(2)
    const ahri = CHAMPION_BY_NAME.get('阿狸')!; // K/DA(3) / 编舞师(2) -> 凑2编舞师

    const collabIds = new Set([mundo.id, garen.id, ahri.id]);
    const ev = evaluateBoard([mundo, garen, mel, kayn, ahri], collabIds, { 法师: 1 });

    // 非单人已激活: R&B(1), 心之钢(1), 编舞师(2), 法师(1+1=2), 合奏(3) => 5
    expect(ev.activeNonUniqueCount).toBe(5);
    // 单人已激活: 唱片大亨, 合成器浪潮 => 2
    expect(ev.activeUniqueCount).toBe(2);
    expect(ev.collabCount).toBe(3);
    expect(ev.collabBreakpoint).toBe(3);
    expect(ev.inspirationsPerRound).toBe(3);
    expect(ev.smeechUnlockReady).toBe(false);
  });

  it('restricts Sona producer suggestions strictly to the 5 official bands', () => {
    const lillia = CHAMPION_BY_NAME.get('莉莉娅')!; // K/DA
    const neeko = CHAMPION_BY_NAME.get('妮蔻')!; // K/DA
    const lucian = CHAMPION_BY_NAME.get('卢锡安')!; // 爵士乐
    const bard = CHAMPION_BY_NAME.get('巴德')!; // 爵士乐
    const nasus = CHAMPION_BY_NAME.get('内瑟斯')!; // 古典乐

    const ev = evaluateBoard([SONA, lillia, neeko, lucian, bard, nasus], new Set([lillia.id, neeko.id]));
    const allowed = new Set<string>(SONA_PRODUCER_BANDS);
    expect(ev.sonaProducerSuggestions.length).toBeGreaterThan(0);
    for (const s of ev.sonaProducerSuggestions) {
      expect(allowed.has(s.traitName)).toBe(true);
    }
    expect(ev.sonaProducerSuggestions[0].traitName).toBe('K/DA');
    expect(ev.sonaProducerSuggestions[0].isTopPick).toBe(true);
    expect(ev.sonaProducerSuggestions[0].effect).toBe('activate');
    expect(ev.sonaProducerSuggestions[0].toBreakpoint).toBe(3);

    // 无任何 2/4 断层乐队时（即使有 2 古典乐/2 爵士乐），兜底首位推荐【心之钢】
    const evFallback = evaluateBoard([SONA, lucian, bard, nasus], new Set());
    expect(evFallback.sonaProducerSuggestions[0].traitName).toBe('心之钢');
    expect(evFallback.sonaProducerSuggestions[0].isTopPick).toBe(true);
    expect(evFallback.sonaProducerSuggestions[0].addsJazzTrait).toBe(true);
    expect(evFallback.sonaProducerSuggestions[0].effect).toBe('activate');
    expect(evFallback.sonaProducerSuggestions[0].toBreakpoint).toBe(1);
  });
});

describe('Multi-Stage Optimizer & Coaching Features', () => {
  it('prioritizes high-cost units over low-cost trait bots in 9/10 combat boards', () => {
    const lowCostIds = PLAYABLE_COLLAB_CANDIDATES.filter((c) => c.cost === 1)
      .slice(0, 6)
      .map((c) => c.id);

    const planDone = generateMatchPlan(lowCostIds, {
      emblems: {},
      excludeHardUnlocks: true,
      inspirationCount: 20,
    });

    // 灵光满20：8级与9级默认首位应为纯战力/高费九五实战版，丢弃低费3合奏
    const lv8 = planDone.stages.find((s) => s.key === 'lv8')!;
    expect(lv8.variants[0].key).toBe('lv8_combat');
    expect(lv8.variants[0].evaluation.collabBreakpoint).toBeLessThan(3);

    const lv9Smeech = planDone.stages.find((s) => s.key === 'lv9_smeech')!;
    const lv9Default = lv9Smeech.variants[0];
    expect(lv9Default.key).toBe('lv9_smeech_highcap');
    const lv9Non7 = lv9Default.units.filter((u) => u.cost < 7);
    const lv9Avg = lv9Non7.reduce((s, u) => s + u.cost, 0) / lv9Non7.length;
    expect(lv9Avg).toBeGreaterThanOrEqual(3.2);

    const lv10 = planDone.stages.find((s) => s.key === 'lv10_cap')!;
    const lv10High = lv10.variants[0];
    expect(lv10High.key).toBe('cap_highcost');
    const lv10Non7 = lv10High.units.filter((u) => u.cost < 7);
    const lv10Avg = lv10Non7.reduce((s, u) => s + u.cost, 0) / lv10Non7.length;
    expect(lv10Avg).toBeGreaterThanOrEqual(3.2);
    expect(lv10High.units.some((u) => u.cost === 1)).toBe(false);

    // 零孤儿卡均衡验证：除史密奇/娑娜外，每张弈子至少参与 1 条已激活非单人羁绊
    const activeNonUniqueSet = (ev: typeof lv10High.evaluation) =>
      new Set(ev.traits.filter((t) => t.active && !t.isUnique).map((t) => t.name));
    const lv9Active = activeNonUniqueSet(lv9Default.evaluation);
    const lv9Orphans = lv9Default.units.filter(
      (u) => u.id !== SMEECH.id && u.id !== SONA.id && !u.traits.some((t) => lv9Active.has(t))
    );
    expect(lv9Orphans.length).toBe(0);

    const lv10Active = activeNonUniqueSet(lv10High.evaluation);
    const lv10Orphans = lv10High.units.filter(
      (u) => u.id !== SMEECH.id && u.id !== SONA.id && !u.traits.some((t) => lv10Active.has(t))
    );
    expect(lv10Orphans.length).toBe(0);
  });

  it('provides a dedicated Pivot-84 (8-level 4-cost) fallback variant', () => {
    const ids = COLLAB_PRESETS[0].names.map((n) => CHAMPION_BY_NAME.get(n)!.id);
    const plan = generateMatchPlan(ids, {
      emblems: {},
      excludeHardUnlocks: true,
      inspirationCount: 6,
    });

    const lv8 = plan.stages.find((s) => s.key === 'lv8')!;
    const pivot84 = lv8.variants.find((v) => v.key === 'lv8_pivot_84');
    expect(pivot84).toBeDefined();
    expect(pivot84!.units.length).toBe(8);
    expect(pivot84!.units.every((u) => u.cost <= 4)).toBe(true);
    expect(pivot84!.units.filter((u) => u.cost === 4).length).toBeGreaterThanOrEqual(2);
    expect(pivot84!.rollAdvice.verdict).toBe('stabilize_roll');
    expect(pivot84!.keepOnBench.length).toBeGreaterThan(0);

    const active84 = new Set(
      pivot84!.evaluation.traits.filter((t) => t.active && !t.isUnique).map((t) => t.name)
    );
    const collabSet = new Set(ids);
    const orphans84 = pivot84!.units.filter((u) => {
      const eff = collabSet.has(u.id) ? [...u.traits, '合奏'] : u.traits;
      return !eff.some((t) => active84.has(t));
    });
    expect(orphans84.length).toBe(0);
  });

  it('respects realistic TFT shop odds and unlock levels across every stage', () => {
    const highCostIds = PLAYABLE_COLLAB_CANDIDATES.filter((c) => c.cost === 5)
      .slice(0, 6)
      .map((c) => c.id);

    const pools = [
      ...COLLAB_PRESETS.map((p) => p.names.map((n) => CHAMPION_BY_NAME.get(n)!.id)),
      highCostIds,
    ];

    for (const ids of pools) {
      const plan = generateMatchPlan(ids, {
        emblems: {},
        excludeHardUnlocks: true,
        inspirationCount: 0,
      });

      const early = plan.stages.find((s) => s.key === 'early')!;
      const e4 = early.variants.find((v) => v.key === 'early_4')!;
      const e5 = early.variants.find((v) => v.key === 'early_5')!;
      expect(e4.level).toBe(4);
      expect(e4.units.every((u) => u.cost <= 2)).toBe(true);
      expect(e4.keepOnBench.every((k) => k.champion.cost <= 3)).toBe(true);
      expect(e4.flexAlternatives.every((g) => g.champions.every((c) => c.cost <= 2))).toBe(true);

      expect(e5.level).toBe(5);
      expect(e5.units.every((u) => u.cost <= 3)).toBe(true);
      expect(e5.keepOnBench.every((k) => k.champion.cost <= 3)).toBe(true);
      expect(e5.flexAlternatives.every((g) => g.champions.every((c) => c.cost <= 3))).toBe(true);

      const mid = plan.stages.find((s) => s.key === 'mid')!;
      const m6 = mid.variants.find((v) => v.key === 'mid_6')!;
      const m7 = mid.variants.find((v) => v.key === 'mid_7')!;
      expect(m6.level).toBe(6);
      expect(m6.units.every((u) => u.cost <= 3)).toBe(true);
      expect(m6.keepOnBench.every((k) => k.champion.cost <= 3)).toBe(true);
      expect(m6.flexAlternatives.every((g) => g.champions.every((c) => c.cost <= 3))).toBe(true);

      expect(m7.level).toBe(7);
      expect(m7.units.every((u) => u.cost <= 4)).toBe(true);
      expect(m7.keepOnBench.every((k) => k.champion.cost <= 4)).toBe(true);
      expect(m7.flexAlternatives.every((g) => g.champions.every((c) => c.cost <= 4))).toBe(true);

      const lv8 = plan.stages.find((s) => s.key === 'lv8')!;
      for (const v of lv8.variants) {
        expect(v.level).toBe(8);
        expect(v.units.every((u) => u.cost <= 4)).toBe(true);
        expect(v.flexAlternatives.every((g) => g.champions.every((c) => c.cost <= 4))).toBe(true);
      }

      // 所有阶段场上弈子必须满足官方解锁等级门槛
      for (const stage of plan.stages) {
        for (const v of stage.variants) {
          for (const u of v.units) {
            const cond = UNLOCK_CONDITIONS[u.name];
            if (cond && u.cost < 7) {
              expect(cond.minLevel).toBeLessThanOrEqual(v.level);
            }
          }
        }
      }
    }
  });

  it('includes keepOnBench, flexAlternatives, rollAdvice, and decoupled temporaryUnlockUnits', () => {
    const ids = COLLAB_PRESETS[0].names.map((n) => CHAMPION_BY_NAME.get(n)!.id);
    const plan = generateMatchPlan(ids, {
      emblems: {},
      excludeHardUnlocks: true,
      inspirationCount: 8,
    });

    for (const stage of plan.stages) {
      for (const v of stage.variants) {
        expect(v.rollAdvice.verdictLabel.length).toBeGreaterThan(0);
        expect(v.rollAdvice.whenToRoll.length).toBeGreaterThan(0);
        expect(v.rollAdvice.whenToHold.length).toBeGreaterThan(0);
        expect(v.keepOnBench.length).toBeGreaterThan(0);
        expect(v.flexAlternatives.length).toBeGreaterThan(0);
      }
    }

    // 9级解锁阶段明确区分临时凑羁绊工具牌
    const lv9Unlock = plan.stages.find((s) => s.key === 'lv9_unlock')!;
    expect(lv9Unlock.variants[0].temporaryUnlockUnits).toBeDefined();
    expect(lv9Unlock.variants[1].temporaryUnlockUnits).toBeDefined();
  });

  it('generates valid full plans for all built-in presets', () => {
    for (const preset of COLLAB_PRESETS) {
      const ids = preset.names.map((n) => CHAMPION_BY_NAME.get(n)!.id);
      const plan = generateMatchPlan(ids, {
        emblems: {},
        excludeHardUnlocks: true,
        inspirationCount: 0,
      });

      expect(plan.stages.length).toBe(6);
      const lv9Unlock = plan.stages.find((s) => s.key === 'lv9_unlock')!;
      for (const v of lv9Unlock.variants) {
        expect(v.units.length).toBe(9);
        expect(v.evaluation.activeNonUniqueCount).toBeGreaterThanOrEqual(9);
        expect(v.units.some((u) => u.id === SMEECH.id)).toBe(false);
        expect(v.units.some((u) => u.id === SONA.id)).toBe(false);
        expect(v.units.some((u) => u.id === BARON.id)).toBe(false);
      }

      const lv9Smeech = plan.stages.find((s) => s.key === 'lv9_smeech')!;
      expect(lv9Smeech.variants[0].units.length).toBe(9);
      expect(lv9Smeech.variants[0].units.some((u) => u.id === SMEECH.id)).toBe(true);

      const lv10 = plan.stages.find((s) => s.key === 'lv10_cap')!;
      for (const v of lv10.variants) {
        expect(v.units.length).toBe(10);
        expect(v.units.some((u) => u.id === SMEECH.id)).toBe(true);
        expect(v.units.some((u) => u.id === SONA.id)).toBe(true);
      }
    }
  });

  it('passes 50 randomized and edge-case collab pools with 100% Smeech 9-trait guarantee', () => {
    const cases: string[][] = [];
    for (let i = 0; i < 45; i++) {
      const size = i % 3 === 0 ? 5 : 6;
      const picked = seededShuffle(PLAYABLE_COLLAB_CANDIDATES, 1000 + i * 97).slice(0, size);
      cases.push(picked.map((c) => c.id));
    }
    cases.push(
      PLAYABLE_COLLAB_CANDIDATES.filter((c) => c.cost === 1).slice(0, 6).map((c) => c.id),
      PLAYABLE_COLLAB_CANDIDATES.filter((c) => c.cost === 5).slice(0, 6).map((c) => c.id),
      PLAYABLE_COLLAB_CANDIDATES.filter((c) => c.isFrontline).slice(0, 6).map((c) => c.id),
      PLAYABLE_COLLAB_CANDIDATES.filter((c) => !c.isFrontline).slice(0, 6).map((c) => c.id),
      PLAYABLE_COLLAB_CANDIDATES.filter((c) => c.cost === 4).slice(0, 5).map((c) => c.id)
    );

    let maxMs = 0;
    for (const ids of cases) {
      const plan = generateMatchPlan(ids, {
        emblems: {},
        excludeHardUnlocks: true,
        inspirationCount: 20,
      });
      maxMs = Math.max(maxMs, plan.computeMs);

      const early = plan.stages.find((s) => s.key === 'early')!;
      expect(early.variants[0].units.length).toBe(4);
      expect(early.variants[1].units.length).toBe(5);

      const mid = plan.stages.find((s) => s.key === 'mid')!;
      expect(mid.variants[0].units.length).toBe(6);
      expect(mid.variants[1].units.length).toBe(7);

      const lv8 = plan.stages.find((s) => s.key === 'lv8')!;
      expect(lv8.variants[0].units.length).toBe(8);

      const lv9Unlock = plan.stages.find((s) => s.key === 'lv9_unlock')!;
      for (const v of lv9Unlock.variants) {
        expect(v.units.length).toBe(9);
        expect(v.evaluation.activeNonUniqueCount).toBeGreaterThanOrEqual(9);
        expect(v.units.some((u) => u.id === SMEECH.id || u.id === SONA.id || u.id === BARON.id)).toBe(false);
      }

      const lv9Smeech = plan.stages.find((s) => s.key === 'lv9_smeech')!;
      expect(lv9Smeech.variants[0].units.length).toBe(9);
      expect(lv9Smeech.variants[0].units.some((u) => u.id === SMEECH.id)).toBe(true);

      const lv10 = plan.stages.find((s) => s.key === 'lv10_cap')!;
      for (const v of lv10.variants) {
        expect(v.units.length).toBe(10);
        expect(v.units.some((u) => u.id === SMEECH.id)).toBe(true);
        expect(v.units.some((u) => u.id === SONA.id)).toBe(true);
      }
    }

    expect(maxMs).toBeLessThan(2000);
  }, 15000);

  it('excludes hard and conditional unlocks (Rakan, Pyke, etc.) from non-collab slots by default', () => {
    const bannedNames = new Set([
      '洛',
      '派克',
      '弗拉基米尔',
      '阿利斯塔',
      '扎克',
      '萨勒芬妮',
      '拉露恩',
      '凯尔',
      '薇恩',
    ]);

    for (const preset of COLLAB_PRESETS) {
      const ids = preset.names.map((n) => CHAMPION_BY_NAME.get(n)!.id);
      const collabSet = new Set(ids);
      const plan = generateMatchPlan(ids, {
        emblems: {},
        excludeHardUnlocks: true,
        inspirationCount: 20,
      });

      for (const stage of plan.stages) {
        for (const v of stage.variants) {
          for (const u of v.units) {
            if (!collabSet.has(u.id)) {
              expect(bannedNames.has(u.name)).toBe(false);
            }
          }
        }
      }
    }
  });

  it('keeps realistic core-comp economy (1-2 tanks, 1-2 same-type carries, capped 4/5-costs)', () => {
    const isTank = (c: { role: string; name: string }) =>
      c.role.includes('坦克') || c.name === '努努和威朗普';
    const dmgType = (c: { role: string; name: string }) => {
      if (isTank(c)) return 'none';
      if (c.role.includes('魔法')) return 'ap';
      if (c.role.includes('物理') || c.role.includes('混伤')) return 'ad';
      return 'none';
    };

    for (const preset of COLLAB_PRESETS) {
      const ids = preset.names.map((n) => CHAMPION_BY_NAME.get(n)!.id);
      const plan = generateMatchPlan(ids, {
        emblems: {},
        excludeHardUnlocks: true,
        inspirationCount: 20,
      });

      const lv8 = plan.stages.find((s) => s.key === 'lv8')!;
      const lv8Combat = lv8.variants.find((v) => v.key === 'lv8_combat')!;
      const lv8Pivot = lv8.variants.find((v) => v.key === 'lv8_pivot_84')!;

      for (const v of [lv8Combat, lv8Pivot]) {
        const fours = v.units.filter((u) => u.cost === 4);
        expect(fours.length).toBeGreaterThanOrEqual(2);
        expect(fours.length).toBeLessThanOrEqual(4);

        const highTanks = fours.filter((u) => isTank(u));
        const highCarries = fours.filter((u) => !isTank(u));
        expect(highTanks.length).toBeGreaterThanOrEqual(1);
        expect(highTanks.length).toBeLessThanOrEqual(2);
        expect(highCarries.length).toBeGreaterThanOrEqual(1);
        expect(highCarries.length).toBeLessThanOrEqual(2);
      }

      // 迫降 84 高费主 C 尽量同输出类别（不混 AD+AP 4费）
      const pivotCarries = lv8Pivot.units.filter((u) => u.cost === 4 && !isTank(u));
      const pivotTypes = new Set(pivotCarries.map(dmgType));
      expect(pivotTypes.size).toBeLessThanOrEqual(1);

      const lv9 = plan.stages.find((s) => s.key === 'lv9_smeech')!.variants.find((v) => v.key === 'lv9_smeech_highcap')!;
      expect(lv9.units.filter((u) => u.cost === 5).length).toBeLessThanOrEqual(3);
      expect(lv9.units.filter((u) => u.cost === 4 || u.cost === 5).length).toBeLessThanOrEqual(6);

      const lv10 = plan.stages.find((s) => s.key === 'lv10_cap')!.variants.find((v) => v.key === 'cap_highcost')!;
      expect(lv10.units.filter((u) => u.cost === 5).length).toBeLessThanOrEqual(4);
      expect(lv10.units.some((u) => u.cost === 1)).toBe(false);
    }
  });

  it('supports no-collab mid fallback and custom Pivot-84 carry (Jinx)', () => {
    const ids = COLLAB_PRESETS[0].names.map((n) => CHAMPION_BY_NAME.get(n)!.id);
    const jinx = CHAMPION_BY_NAME.get('金克丝')!;
    const plan = generateMatchPlan(ids, {
      emblems: {},
      excludeHardUnlocks: true,
      inspirationCount: 0,
      pivotCarryId: jinx.id,
    });

    const mid = plan.stages.find((s) => s.key === 'mid')!;
    expect(mid.variants.some((v) => v.key === 'mid_7_no_collab')).toBe(true);

    const lv8 = plan.stages.find((s) => s.key === 'lv8')!;
    const pivot = lv8.variants.find((v) => v.key === 'lv8_pivot_84')!;
    expect(pivot.units.some((u) => u.id === jinx.id)).toBe(true);
    expect(pivot.units.filter((u) => u.cost === 4).length).toBeLessThanOrEqual(4);
    expect(pivot.units.some((u) => u.cost === 4 && u.role.includes('坦克'))).toBe(true);

    const isTank = (c: { role: string; name: string }) =>
      c.role.includes('坦克') || c.name === '努努和威朗普';
    const otherFourCarries = pivot.units.filter(
      (u) => u.cost === 4 && !isTank(u) && u.id !== jinx.id
    );
    for (const c of otherFourCarries) {
      expect(c.role.includes('魔法')).toBe(false);
    }

    const active84 = new Set(
      pivot.evaluation.traits.filter((t) => t.active && !t.isUnique).map((t) => t.name)
    );
    const collabSet = new Set(ids);
    const orphans = pivot.units.filter((u) => {
      const eff = collabSet.has(u.id) ? [...u.traits, '合奏'] : u.traits;
      return !eff.some((t) => active84.has(t));
    });
    expect(orphans.length).toBe(0);
  });

  it('maintains smooth stage-to-stage unit continuity across presets', () => {
    const keptCount = (a: { id: string }[], b: { id: string }[]) => {
      const setA = new Set(a.map((u) => u.id));
      return b.filter((u) => setA.has(u.id)).length;
    };

    for (const preset of COLLAB_PRESETS) {
      const ids = preset.names.map((n) => CHAMPION_BY_NAME.get(n)!.id);
      const plan = generateMatchPlan(ids, {
        emblems: {},
        excludeHardUnlocks: true,
        inspirationCount: 20,
      });

      const e4 = plan.stages.find((s) => s.key === 'early')!.variants.find((v) => v.key === 'early_4')!.units;
      const e5 = plan.stages.find((s) => s.key === 'early')!.variants.find((v) => v.key === 'early_5')!.units;
      const m6 = plan.stages.find((s) => s.key === 'mid')!.variants.find((v) => v.key === 'mid_6')!.units;
      const m7 = plan.stages.find((s) => s.key === 'mid')!.variants.find((v) => v.key === 'mid_7')!.units;
      const lv8 = plan.stages.find((s) => s.key === 'lv8')!.variants[0].units;
      const lv9 = plan.stages.find((s) => s.key === 'lv9_smeech')!.variants.find((v) => v.key === 'lv9_smeech_highcap')!.units;
      const lv10 = plan.stages.find((s) => s.key === 'lv10_cap')!.variants.find((v) => v.key === 'cap_highcost')!.units;

      expect(keptCount(e4, e5)).toBeGreaterThanOrEqual(3);
      expect(keptCount(e5, m6)).toBeGreaterThanOrEqual(3);
      expect(keptCount(m6, m7)).toBeGreaterThanOrEqual(4);
      expect(keptCount(m7, lv8)).toBeGreaterThanOrEqual(3);
      expect(keptCount(lv9, lv10)).toBeGreaterThanOrEqual(6);
    }
  });

  it('loads valid MetaTFT snapshot with no NaN values', () => {
    expect(DEFAULT_META_STATS.compRankings.length).toBeGreaterThan(10);
    expect(DEFAULT_META_STATS.traitStats.length).toBeGreaterThan(20);
    expect(DEFAULT_META_STATS.unitStats.length).toBeGreaterThan(50);
    expect(Object.keys(DEFAULT_META_STATS.lookups.traitApiToMeta).length).toBeGreaterThan(20);
    expect(Object.keys(DEFAULT_META_STATS.lookups.itemApiToName).length).toBeGreaterThan(20);

    for (const c of DEFAULT_META_STATS.compRankings) {
      expect(Number.isFinite(c.avgPlace)).toBe(true);
      expect(Number.isFinite(c.smoothedAvg)).toBe(true);
      expect(c.unitIds.length).toBeGreaterThan(0);
    }
    for (const t of DEFAULT_META_STATS.traitStats) {
      expect(Number.isFinite(t.avgPlace)).toBe(true);
      expect(Number.isFinite(t.strengthScore)).toBe(true);
    }
    for (const u of DEFAULT_META_STATS.unitStats) {
      expect(Number.isFinite(u.avgPlace)).toBe(true);
      expect(Number.isFinite(u.strengthScore)).toBe(true);
    }
  });

  it('supports 2C+2T core auto-assignment and manual pinning in Lv9/Lv10', () => {
    const ids = COLLAB_PRESETS[0].names.map((n) => CHAMPION_BY_NAME.get(n)!.id);

    // 1) Auto 2C+2T in Lv9 Smeech & Lv10 Cap
    const autoPlan = generateMatchPlan(ids, {
      emblems: {},
      excludeHardUnlocks: true,
      inspirationCount: 20,
      useMetaStrength: true,
    });
    const lv9Auto = autoPlan.stages.find((s) => s.key === 'lv9_smeech')!.variants[0];
    expect(lv9Auto.coreSummary?.coreCarries.length).toBe(2);
    expect(lv9Auto.coreSummary?.coreTanks.length).toBe(2);
    expect(lv9Auto.coreSummary?.coreBuffedTraits.length).toBeGreaterThan(0);
    expect(lv9Auto.placedUnits.some((p) => p.itemHolderRole === 'main_tank')).toBe(true);
    expect(lv9Auto.placedUnits.some((p) => p.itemHolderRole === 'sub_tank')).toBe(true);

    const lv10Auto = autoPlan.stages.find((s) => s.key === 'lv10_cap')!.variants[0];
    expect(lv10Auto.coreSummary?.coreCarries.length).toBe(2);
    expect(lv10Auto.coreSummary?.coreTanks.length).toBe(2);
    expect(lv10Auto.coreSummary?.coreBuffedTraits.length).toBeGreaterThan(0);

    // 2) Manual pin (e.g. Jinx + Leona + Garen)
    const jinx = CHAMPION_BY_NAME.get('金克丝')!;
    const leona = CHAMPION_BY_NAME.get('蕾欧娜')!;
    const garen = CHAMPION_BY_NAME.get('盖伦')!;
    const pinnedPlan = generateMatchPlan(ids, {
      emblems: {},
      excludeHardUnlocks: true,
      inspirationCount: 20,
      coreCarryIds: [jinx.id],
      coreTankIds: [leona.id, garen.id],
      useMetaStrength: false,
    });

    const lv9Pinned = pinnedPlan.stages.find((s) => s.key === 'lv9_smeech')!.variants[0];
    expect(lv9Pinned.units.some((u) => u.id === jinx.id)).toBe(true);
    expect(lv9Pinned.units.some((u) => u.id === leona.id)).toBe(true);
    expect(lv9Pinned.units.some((u) => u.id === garen.id)).toBe(true);

    const lv10Pinned = pinnedPlan.stages.find((s) => s.key === 'lv10_cap')!.variants[0];
    expect(lv10Pinned.units.some((u) => u.id === jinx.id)).toBe(true);
    expect(lv10Pinned.units.some((u) => u.id === leona.id)).toBe(true);
    expect(lv10Pinned.units.some((u) => u.id === garen.id)).toBe(true);
  });
});

describe('Planner Persistence, Looted 4-Cost Pivot & Global Damage Route', () => {
  it('sanitizes and restores persisted collab cards and inspiration progress', () => {
    const ids = COLLAB_PRESETS[0].names.map((n) => CHAMPION_BY_NAME.get(n)!.id);
    const xayah = CHAMPION_BY_NAME.get('霞')!;
    const jinx = CHAMPION_BY_NAME.get('金克丝')!;
    const leona = CHAMPION_BY_NAME.get('蕾欧娜')!;

    const parsed = parsePersistedPlannerState(
      JSON.stringify({
        selectedCollabIds: ids,
        emblems: { 法师: 2, 不存在羁绊: 1 },
        excludeHardUnlocks: false,
        useMetaStrength: false,
        inspirationCount: 17,
        pivotCarryId: xayah.id,
        coreCarryIds: [jinx.id],
        coreTankIds: [leona.id],
        activeStageKey: 'mid',
        activeVariantIndex: 1,
        activeView: 'rankings',
      })
    );
    expect(parsed.selectedCollabIds).toEqual(ids);
    expect(parsed.emblems).toEqual({ 法师: 2 });
    expect(parsed.inspirationCount).toBe(17);
    expect(parsed.pivotCarryId).toBe(xayah.id);
    expect(parsed.coreCarryIds).toEqual([jinx.id]);
    expect(parsed.coreTankIds).toEqual([leona.id]);
    expect(parsed.activeStageKey).toBe('mid');
    expect(parsed.activeVariantIndex).toBe(1);
    expect(parsed.excludeHardUnlocks).toBe(false);
    expect(parsed.activeView).toBe('rankings');

    expect(parsePersistedPlannerState('not-json')).toEqual({});
    const cleaned = parsePersistedPlannerState(
      JSON.stringify({
        inspirationCount: 999,
        selectedCollabIds: ['not-a-champion', SONA.id],
        emblems: { 法师: 5, 伪造: 2 },
        pivotCarryId: 'missing',
        activeStageKey: 'unknown',
        activeVariantIndex: -3,
        coreCarryIds: [ids[0], ids[0], 'bad'],
      })
    );
    expect(cleaned.inspirationCount).toBe(40);
    expect(cleaned.selectedCollabIds).toEqual([]);
    expect(cleaned.emblems).toEqual({ 法师: 3 });
    expect(cleaned.pivotCarryId).toBeUndefined();
    expect(cleaned.activeStageKey).toBeUndefined();
    expect(cleaned.activeVariantIndex).toBeUndefined();
    expect(cleaned.coreCarryIds).toEqual([ids[0]]);
  });

  it('supports early/mid transition around a looted 4-cost pivot with one locked damage route', () => {
    const ids = COLLAB_PRESETS[0].names.map((n) => CHAMPION_BY_NAME.get(n)!.id);
    const xayah = CHAMPION_BY_NAME.get('霞')!;
    const ahri = CHAMPION_BY_NAME.get('阿狸')!;

    const planAd = generateMatchPlan(ids, {
      emblems: {},
      excludeHardUnlocks: true,
      inspirationCount: 0,
      pivotCarryId: xayah.id,
    });
    const getVariant = (plan: typeof planAd, stageKey: string, variantKey: string) =>
      plan.stages.find((s) => s.key === stageKey)!.variants.find((v) => v.key === variantKey)!;

    for (const [stageKey, variantKey] of [
      ['early', 'early_4'],
      ['early', 'early_5'],
      ['mid', 'mid_6'],
      ['mid', 'mid_7'],
      ['mid', 'mid_7_no_collab'],
    ] as const) {
      const v = getVariant(planAd, stageKey, variantKey);
      expect(v.units.some((u) => u.id === xayah.id)).toBe(true);
      expect(v.coreSummary?.damageFocus).toBe('AD物理');
    }

    for (const stageKey of ['lv8', 'lv9_smeech', 'lv10_cap'] as const) {
      const stage = planAd.stages.find((s) => s.key === stageKey)!;
      for (const v of stage.variants) {
        expect(v.units.some((u) => u.id === xayah.id)).toBe(true);
        expect(v.coreSummary?.damageFocus).toBe('AD物理');
      }
    }
    const early4 = getVariant(planAd, 'early', 'early_4');
    expect(early4.keepOnBench.some((k) => k.tag.includes(`围绕${xayah.name}`))).toBe(true);

    const planAp = generateMatchPlan(ids, {
      emblems: {},
      excludeHardUnlocks: true,
      inspirationCount: 20,
      pivotCarryId: ahri.id,
    });
    const focusesAp = new Set(
      planAp.stages.flatMap((s) => s.variants.map((v) => v.coreSummary?.damageFocus))
    );
    expect(focusesAp).toEqual(new Set(['AP法系']));
    for (const [stageKey, variantKey] of [
      ['early', 'early_4'],
      ['early', 'early_5'],
      ['mid', 'mid_6'],
      ['mid', 'mid_7'],
    ] as const) {
      expect(getVariant(planAp, stageKey, variantKey).units.some((u) => u.id === ahri.id)).toBe(true);
    }
    for (const stageKey of ['lv8', 'lv9_smeech', 'lv10_cap'] as const) {
      const stage = planAp.stages.find((s) => s.key === stageKey)!;
      for (const v of stage.variants) {
        expect(v.units.some((u) => u.id === ahri.id)).toBe(true);
        expect(v.coreSummary?.damageFocus).toBe('AP法系');
      }
    }
  });

  it('keeps a single AD/AP route across every stage and avoids recommending Yone/warrior carries', () => {
    const yone = CHAMPION_BY_NAME.get('永恩')!;
    expect(PIVOT_84_CARRIES.some((c) => c.name === '永恩')).toBe(false);

    const dmgPref = (c: { role: string; name: string }): 'ap' | 'ad' | 'none' => {
      if (c.role.includes('坦克') || c.name === '努努和威朗普') return 'none';
      if (c.role.includes('魔法')) return 'ap';
      return 'ad';
    };

    for (const preset of COLLAB_PRESETS) {
      const ids = preset.names.map((n) => CHAMPION_BY_NAME.get(n)!.id);
      const plan = generateMatchPlan(ids, {
        emblems: {},
        excludeHardUnlocks: true,
        inspirationCount: 20,
      });

      const focuses = new Set(
        plan.stages.flatMap((s) => s.variants.map((v) => v.coreSummary?.damageFocus))
      );
      expect(focuses.size).toBe(1);
      expect(focuses.has('双核混伤')).toBe(false);
      const focus = [...focuses][0];
      const focusPref = focus === 'AP法系' ? 'ap' : 'ad';

      for (const stageKey of ['lv8', 'lv9_smeech', 'lv10_cap'] as const) {
        const stage = plan.stages.find((s) => s.key === stageKey)!;
        for (const v of stage.variants) {
          expect(v.units.some((u) => u.id === yone.id)).toBe(false);
          const coreHighCarries = (v.coreSummary?.coreCarries || []).filter(
            (u) => u.cost >= 4 && u.cost <= 5 && u.id !== SONA.id && u.id !== SMEECH.id
          );
          for (const core of coreHighCarries) {
            expect(dmgPref(core)).toBe(focusPref);
            expect(isMeleeCarryChampion(core)).toBe(false);
          }
        }
      }
    }
  });
});
