import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Coins,
  Dice5,
  Lightbulb,
  Music2,
  Shield,
  Swords,
} from 'lucide-react';
import { ITEM_BY_NAME, TRAIT_BY_NAME } from '../data/dataset';
import { buildMetaStrengthIndex } from '../data/metaStatsService';
import { AUGMENT_TIPS, ITEM_BUILDS } from '../data/s19Meta';
import type { BoardEvaluation, Champion, MetaStatsSnapshot, StageVariant } from '../engine/types';
import { getCostBorderClass } from './uiUtils';

interface CoachingPanelProps {
  variant: StageVariant;
  evaluation: BoardEvaluation;
  metaStats?: MetaStatsSnapshot;
  initialTab?: 'guide' | 'items' | 'augments';
  hideTabs?: boolean;
}

function getFallbackBisItems(champ: Champion, kind: 'carry' | 'tank'): string[] {
  if (champ.name === '娑娜') return ['蓝霸服', '灭世者的死亡之帽', '大天使之杖'];
  if (champ.name === '史密奇') return ['汲取剑', '泰坦的坚决', '斯特拉克的挑战护手'];
  if (kind === 'tank') return ['狂徒铠甲', '石像鬼石板甲', '巨龙之爪'];
  if (champ.role.includes('魔法')) return ['蓝霸服', '珠光护手', '灭世者的死亡之帽'];
  if (champ.role.includes('战士') || champ.role.includes('刺客')) {
    return ['汲取剑', '泰坦的坚决', '斯特拉克的挑战护手'];
  }
  return ['鬼索的狂暴之刃', '无尽之刃', '最后的轻语'];
}

function getVerdictStyle(verdict: StageVariant['rollAdvice']['verdict']): {
  box: string;
  badge: string;
} {
  switch (verdict) {
    case 'no_roll':
      return {
        box: 'border-emerald-500/35 bg-emerald-950/20',
        badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
      };
    case 'light_roll':
      return {
        box: 'border-amber-500/35 bg-amber-950/20',
        badge: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
      };
    case 'stabilize_roll':
      return {
        box: 'border-orange-500/45 bg-orange-950/25',
        badge: 'bg-orange-500/20 text-orange-300 border-orange-400/40',
      };
    case 'cap_or_allin':
      return {
        box: 'border-pink-500/40 bg-fuchsia-950/20',
        badge: 'bg-fuchsia-500/20 text-pink-200 border-pink-400/40',
      };
  }
}

export function CoachingPanel({
  variant,
  evaluation,
  metaStats,
  initialTab = 'guide',
  hideTabs = false,
}: CoachingPanelProps) {
  const [tab, setTab] = useState<'guide' | 'items' | 'augments'>(initialTab);
  const effectiveTab = hideTabs ? initialTab : tab;
  const verdictStyle = getVerdictStyle(variant.rollAdvice.verdict);
  const metaIndex = useMemo(
    () => (metaStats ? buildMetaStrengthIndex(metaStats) : null),
    [metaStats]
  );

  const dynamicEquipCards = useMemo(() => {
    const cs = variant.coreSummary;
    if (!cs) return [];
    const list: Array<{ label: string; kind: 'carry' | 'tank'; champ: Champion; items: string[]; badgeClass: string }> = [];
    if (cs.coreCarries[0]) {
      const c = cs.coreCarries[0];
      list.push({
        label: '主C',
        kind: 'carry',
        champ: c,
        items: metaIndex?.unitBisMap.get(c.id) || getFallbackBisItems(c, 'carry'),
        badgeClass: 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/40',
      });
    }
    if (cs.coreCarries[1]) {
      const c = cs.coreCarries[1];
      list.push({
        label: '副C',
        kind: 'carry',
        champ: c,
        items: metaIndex?.unitBisMap.get(c.id) || getFallbackBisItems(c, 'carry'),
        badgeClass: 'bg-sky-500/20 text-sky-200 border-sky-400/40',
      });
    }
    if (cs.coreTanks[0]) {
      const c = cs.coreTanks[0];
      list.push({
        label: '主坦',
        kind: 'tank',
        champ: c,
        items: metaIndex?.unitBisMap.get(c.id) || getFallbackBisItems(c, 'tank'),
        badgeClass: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
      });
    }
    if (cs.coreTanks[1]) {
      const c = cs.coreTanks[1];
      list.push({
        label: '副坦',
        kind: 'tank',
        champ: c,
        items: metaIndex?.unitBisMap.get(c.id) || getFallbackBisItems(c, 'tank'),
        badgeClass: 'bg-orange-500/20 text-orange-200 border-orange-400/40',
      });
    }
    return list;
  }, [variant.coreSummary, metaIndex]);

  return (
    <aside className="gold-panel flex flex-col gap-2.5 rounded-xl p-3 h-fit">
      {/* Tabs */}
      {!hideTabs && (
        <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-800 bg-[#0A101D] p-1">
          {[
            { key: 'guide', label: '运营指挥', icon: Lightbulb },
            { key: 'items', label: '装备分配', icon: Swords },
            { key: 'augments', label: '海克斯', icon: Shield },
          ].map(({ key, label, icon: Icon }) => {
            const active = effectiveTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key as typeof tab)}
                className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold transition ${
                  active
                    ? 'bg-[#C8AA6E] text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>
      )}

      {effectiveTab === 'guide' && (
        <div className="space-y-2.5">
          {/* 1. Roll Decision Card */}
          <div className={`rounded-lg border p-2.5 ${verdictStyle.box}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 text-[11px] font-bold text-[#F0E6D2]">
                <Dice5 className="h-3.5 w-3.5 text-amber-300" />
                主动 D 牌决策
              </span>
              <span className="text-[10px] text-slate-300">
                {variant.rollAdvice.targetGold}
              </span>
            </div>
            <div className="mt-1.5">
              <span
                className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-bold ${verdictStyle.badge}`}
              >
                {variant.rollAdvice.verdictLabel}
              </span>
            </div>
            <div className="mt-2 space-y-1.5 text-[10.5px] leading-relaxed">
              {variant.rollAdvice.whenToRoll.map((t, i) => (
                <div
                  key={`r-${i}`}
                  className="flex items-start gap-1.5 text-amber-100/90"
                >
                  <span className="shrink-0 font-bold text-amber-400">D：</span>
                  <span>{t}</span>
                </div>
              ))}
              {variant.rollAdvice.whenToHold.map((t, i) => (
                <div
                  key={`h-${i}`}
                  className="flex items-start gap-1.5 text-emerald-100/85"
                >
                  <span className="shrink-0 font-bold text-emerald-400">停：</span>
                  <span>{t}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 2. Sona Producer Trait Suggestions (strictly 5 official bands) */}
          {evaluation.sonaProducerSuggestions.length > 0 && (
            <div className="rounded-lg border border-pink-400/45 bg-fuchsia-950/25 p-2.5">
              <div className="mb-0.5 flex items-center justify-between gap-1">
                <span className="flex items-center gap-1.5 text-[11px] font-bold text-pink-200">
                  <Music2 className="h-3.5 w-3.5 text-cyan-300" />
                  娑娜【音乐总监】客串推荐
                </span>
                <span className="text-[9.5px] text-pink-200/70">限5乐队</span>
              </div>
              <p className="mb-1.5 text-[9.5px] text-slate-400">
                仅可选：心之钢 / K/DA / 五杀乐队 / 真实伤害 / 离子火花
              </p>
              <div className="space-y-1.5">
                {evaluation.sonaProducerSuggestions.map((s) => {
                  const trait = TRAIT_BY_NAME.get(s.traitName);
                  return (
                    <div
                      key={s.traitName}
                      className={`rounded-md border px-2 py-1.5 ${
                        s.isTopPick
                          ? 'border-[#C8AA6E]/70 bg-[#C8AA6E]/10'
                          : 'border-slate-800 bg-slate-900/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[11px]">
                        <span className="flex items-center gap-1.5 font-semibold text-white">
                          {trait && (
                            <img
                              src={trait.iconUrl}
                              alt={s.traitName}
                              className="h-4 w-4 object-contain"
                            />
                          )}
                          {s.traitName}
                          {s.isTopPick && (
                            <span className="rounded bg-[#C8AA6E] px-1 py-0 text-[9px] font-bold text-slate-950">
                              最佳推荐
                            </span>
                          )}
                        </span>
                        <span className="flex shrink-0 items-center gap-1 text-[10px]">
                          {s.addsJazzTrait && (
                            <span className="rounded bg-cyan-500/20 px-1 py-0 text-[9px] font-semibold text-cyan-300">
                              爵士+1
                            </span>
                          )}
                          <span className="font-medium text-amber-300">
                            {s.effect === 'activate'
                              ? `激活 ${s.toBreakpoint}`
                              : s.effect === 'upgrade'
                              ? `升档 ${s.toBreakpoint}`
                              : '团队光环'}
                          </span>
                        </span>
                      </div>
                      <p className="mt-0.5 text-[10px] leading-snug text-slate-300">
                        {s.reason}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. Merged Economy & Coaching Bullets */}
          <div className="rounded-lg border border-slate-800 bg-[#0C1322] p-2.5 space-y-2">
            <div className="rounded-md border border-cyan-500/25 bg-cyan-950/20 px-2 py-1.5">
              <div className="mb-0.5 flex items-center gap-1 text-[10.5px] font-bold text-cyan-300">
                <Coins className="h-3 w-3" />
                经济与拉人口节奏
              </div>
              <p className="text-[10.5px] leading-relaxed text-slate-200">
                {variant.economyTip}
              </p>
            </div>
            <div>
              <div className="mb-1 flex items-center gap-1 text-[10.5px] font-bold text-[#F0E6D2]">
                <Lightbulb className="h-3 w-3 text-amber-300" />
                本阶段运营要点
              </div>
              <ul className="space-y-1">
                {variant.coachingTips.map((tip, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-1.5 text-[10.5px] leading-relaxed text-slate-300"
                  >
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#C8AA6E]" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* 4. Unlock warnings inside current board */}
          {variant.unlockWarning && variant.unlockWarning.length > 0 && (
            <div className="rounded-lg border border-purple-500/35 bg-purple-950/20 p-2.5">
              <div className="mb-1 flex items-center gap-1 text-[10.5px] font-bold text-purple-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                当前阵容含解锁弈子
              </div>
              <ul className="space-y-1 text-[10px] leading-relaxed text-purple-100/85">
                {variant.unlockWarning.map((w, i) => (
                  <li key={i}>• {w}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {effectiveTab === 'items' && (
        <div className="space-y-2.5">
          {dynamicEquipCards.length > 0 && (
            <div className="rounded-lg border border-[#C8AA6E]/35 bg-[#0C1322] p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-[#F0E6D2]">
                  当前双C + 双坦（3~4 套装备）
                </h4>
                <span className="text-[9.5px] text-cyan-300">
                  {metaIndex ? 'MetaTFT BIS' : '定位推荐'}
                </span>
              </div>
              <div className="space-y-1.5">
                {dynamicEquipCards.map((card) => (
                  <div
                    key={`${card.label}-${card.champ.id}`}
                    className="rounded-md border border-slate-800 bg-slate-900/75 p-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={card.champ.avatarUrl}
                          alt={card.champ.name}
                          className={`h-7 w-7 shrink-0 rounded border object-cover ${getCostBorderClass(
                            card.champ.cost
                          )}`}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`rounded border px-1 py-0 text-[9px] font-bold ${card.badgeClass}`}
                            >
                              {card.label}
                            </span>
                            <span className="truncate text-[11px] font-bold text-white">
                              {card.champ.name}
                            </span>
                          </div>
                          <div className="truncate text-[9px] text-slate-400">
                            {card.champ.traits.join(' / ')}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {card.items.map((name) => {
                        const item = ITEM_BY_NAME.get(name);
                        return (
                          <div
                            key={name}
                            className="flex items-center gap-1 rounded border border-slate-700/80 bg-[#0A101D] px-1.5 py-0.5 text-[9.5px] text-slate-200"
                          >
                            {item && (
                              <img
                                src={item.iconUrl}
                                alt={name}
                                className="h-3.5 w-3.5 rounded-sm"
                              />
                            )}
                            {name}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="text-[10.5px] font-semibold text-slate-400 px-0.5">
            经典参考（琴女 / 史密奇 / 通用前排）
          </div>
          {ITEM_BUILDS.map((build) => (
            <div
              key={build.role}
              className="rounded-lg border border-slate-800 bg-[#0C1322] p-2.5"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-[#F0E6D2]">
                  {build.title}
                </h4>
                <span className="text-[10px] text-slate-400">
                  {build.subtitle}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {build.coreItems.map((name) => {
                  const item = ITEM_BY_NAME.get(name);
                  return (
                    <div
                      key={name}
                      className="flex items-center gap-1 rounded-md border border-[#C8AA6E]/40 bg-slate-900 px-1.5 py-1 text-[10px] font-medium text-slate-100"
                    >
                      {item && (
                        <img
                          src={item.iconUrl}
                          alt={name}
                          className="h-4 w-4 rounded-sm"
                        />
                      )}
                      {name}
                    </div>
                  );
                })}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[10px] text-slate-400">
                <span>替代：</span>
                {build.altItems.map((name) => (
                  <span
                    key={name}
                    className="rounded bg-slate-800/80 px-1.5 py-0.5 text-slate-300"
                  >
                    {name}
                  </span>
                ))}
              </div>
              <p className="mt-1.5 text-[10px] leading-relaxed text-slate-400">
                {build.note}
              </p>
            </div>
          ))}
        </div>
      )}

      {effectiveTab === 'augments' && (
        <div className="space-y-2.5">
          {AUGMENT_TIPS.map((a) => (
            <div
              key={a.category}
              className="rounded-lg border border-slate-800 bg-[#0C1322] p-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#F0E6D2]">
                  {a.category}
                </span>
                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                  {a.priority}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
                {a.examples}
              </p>
            </div>
          ))}
          <div className="rounded-lg border border-emerald-500/25 bg-emerald-950/15 p-2.5 text-[11px] leading-relaxed text-emerald-100/90">
            <b>核心原则：</b>这套【合奏 107】属于顶级运营九五，前两个海克斯至少拿 1 个经济/经验类，否则 5 阶段很难顺利上 10 级解锁琴女！
          </div>
        </div>
      )}
    </aside>
  );
}
