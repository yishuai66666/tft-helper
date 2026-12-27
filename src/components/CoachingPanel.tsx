import { useMemo, useState } from 'react';
import {
  Coins,
  Dice5,
  Lightbulb,
  Shield,
  Swords,
} from 'lucide-react';
import { ITEM_BY_NAME } from '../data/dataset';
import { buildMetaStrengthIndex } from '../data/metaStatsService';
import { AUGMENT_TIPS, ITEM_BUILDS } from '../data/s19Meta';
import type { Champion, MetaStatsSnapshot, StageVariant } from '../engine/types';
import { getCostBorderClass } from './uiUtils';

interface CoachingPanelProps {
  variant: StageVariant;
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
    <aside className="gold-panel flex h-fit flex-col gap-3 rounded-xl p-3.5 lg:gap-2.5 lg:p-3">
      {/* Tabs */}
      {!hideTabs && (
        <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-800 bg-[#0A101D] p-1 lg:gap-1 lg:rounded-lg">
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
                className={`flex items-center justify-center gap-1.5 rounded-lg py-3 text-[22px] font-semibold transition lg:gap-1 lg:rounded-md lg:py-1.5 lg:text-[11px] ${
                  active
                    ? 'bg-[#C8AA6E] text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0 lg:h-3.5 lg:w-3.5" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      )}

      {effectiveTab === 'guide' && (
        <div className="space-y-3 lg:space-y-2.5">
          {/* 1. Roll Decision Card */}
          <div className={`rounded-xl border p-3.5 lg:rounded-lg lg:p-2.5 ${verdictStyle.box}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-[26px] font-bold text-[#F0E6D2] lg:gap-1 lg:text-[11px]">
                <Dice5 className="h-6 w-6 text-amber-300 lg:h-3.5 lg:w-3.5" />
                主动 D 牌决策
              </span>
              <span className="text-[20px] text-slate-300 lg:text-[10px]">
                {variant.rollAdvice.targetGold}
              </span>
            </div>
            <div className="mt-2 lg:mt-1.5">
              <span
                className={`inline-block rounded-lg border px-3 py-1 text-[22px] font-bold lg:rounded-md lg:px-2 lg:py-0.5 lg:text-[11px] ${verdictStyle.badge}`}
              >
                {variant.rollAdvice.verdictLabel}
              </span>
            </div>
            <div className="mt-3 space-y-2 text-[22px] leading-relaxed lg:mt-2 lg:space-y-1.5 lg:text-[10.5px]">
              {variant.rollAdvice.whenToRoll.map((t, i) => (
                <div
                  key={`r-${i}`}
                  className="flex items-start gap-2 text-amber-100/90 lg:gap-1.5"
                >
                  <span className="shrink-0 font-bold text-amber-400">D：</span>
                  <span>{t}</span>
                </div>
              ))}
              {variant.rollAdvice.whenToHold.map((t, i) => (
                <div
                  key={`h-${i}`}
                  className="flex items-start gap-2 text-emerald-100/85 lg:gap-1.5"
                >
                  <span className="shrink-0 font-bold text-emerald-400">停：</span>
                  <span>{t}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 2. Merged Economy & Coaching Bullets */}
          <div className="space-y-3 rounded-xl border border-slate-800 bg-[#0C1322] p-3.5 lg:space-y-2 lg:rounded-lg lg:p-2.5">
            <div className="rounded-lg border border-cyan-500/25 bg-cyan-950/20 px-3 py-2.5 lg:rounded-md lg:px-2 lg:py-1.5">
              <div className="mb-1.5 flex items-center gap-2 text-[26px] font-bold text-cyan-300 lg:mb-0.5 lg:gap-1 lg:text-[10.5px]">
                <Coins className="h-5 w-5 lg:h-3 lg:w-3" />
                经济与拉人口节奏
              </div>
              <p className="text-[22px] leading-relaxed text-slate-200 lg:text-[10.5px]">
                {variant.economyTip}
              </p>
            </div>
            <div>
              <div className="mb-1.5 flex items-center gap-2 text-[26px] font-bold text-[#F0E6D2] lg:mb-1 lg:gap-1 lg:text-[10.5px]">
                <Lightbulb className="h-5 w-5 text-amber-300 lg:h-3 lg:w-3" />
                本阶段运营要点
              </div>
              <ul className="space-y-2 lg:space-y-1">
                {variant.coachingTips.slice(0, 2).map((tip, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-[22px] leading-relaxed text-slate-300 lg:gap-1.5 lg:text-[10.5px]"
                  >
                    <span className="mt-3 h-2 w-2 shrink-0 rounded-full bg-[#C8AA6E] lg:mt-1.5 lg:h-1 lg:w-1" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {effectiveTab === 'items' && (
        <div className="space-y-3 lg:space-y-2.5">
          {variant.coreSummary?.damageFocus && (
            <div className="rounded-xl border border-cyan-500/35 bg-cyan-950/20 p-3 text-[22px] leading-relaxed text-cyan-100 lg:rounded-lg lg:p-2 lg:text-[10.5px]">
              <b>本局 4/5 费主C输出路线：{variant.coreSummary.damageFocus}</b>
              <p className="mt-1 text-slate-300">
                （娑娜/史密奇为固定双7费核心，不计入此路线）全程优先做
                {variant.coreSummary.damageFocus === 'AP法系'
                  ? '法术输出装（眼泪 / 大棒 / 拳套）'
                  : '物理输出装（大剑 / 反曲弓 / 拳套）'}
                ，前中期同系打工装可无缝继承给最终主C，不需要物理转法术；若中途改选相反类型的嫖牌核心，路线会整体重算。
              </p>
            </div>
          )}
          {dynamicEquipCards.length > 0 && (
            <div className="space-y-2.5 rounded-xl border border-[#C8AA6E]/35 bg-[#0C1322] p-3.5 lg:space-y-2 lg:rounded-lg lg:p-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-[26px] font-bold text-[#F0E6D2] lg:text-xs">
                  当前双C + 双坦
                </h4>
                <span className="text-[20px] text-cyan-300 lg:text-[9.5px]">
                  {metaIndex ? 'MetaTFT BIS' : '定位推荐'}
                </span>
              </div>
              <div className="space-y-2.5 lg:space-y-1.5">
                {dynamicEquipCards.map((card) => (
                  <div
                    key={`${card.label}-${card.champ.id}`}
                    className="rounded-lg border border-slate-800 bg-slate-900/75 p-3 lg:rounded-md lg:p-2"
                  >
                    <div className="flex items-center gap-3 lg:gap-2">
                      <img
                        src={card.champ.avatarUrl}
                        alt={card.champ.name}
                        className={`h-14 w-14 shrink-0 rounded-lg border-2 object-cover lg:h-7 lg:w-7 lg:rounded lg:border ${getCostBorderClass(
                          card.champ.cost
                        )}`}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 lg:gap-1.5">
                          <span
                            className={`rounded border px-2 py-0.5 text-[20px] font-bold lg:px-1 lg:py-0 lg:text-[9px] ${card.badgeClass}`}
                          >
                            {card.label}
                          </span>
                          <span className="truncate text-[26px] font-bold text-white lg:text-[11px]">
                            {card.champ.name}
                          </span>
                        </div>
                        <div className="truncate text-[20px] text-slate-400 lg:text-[9px]">
                          {card.champ.traits.join(' / ')}
                        </div>
                      </div>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-2 lg:mt-1.5 lg:gap-1">
                      {card.items.map((name) => {
                        const item = ITEM_BY_NAME.get(name);
                        return (
                          <div
                            key={name}
                            className="flex items-center gap-1.5 rounded-md border border-slate-700/80 bg-[#0A101D] px-2.5 py-1.5 text-[20px] text-slate-200 lg:gap-1 lg:rounded lg:px-1.5 lg:py-0.5 lg:text-[9.5px]"
                          >
                            {item && (
                              <img
                                src={item.iconUrl}
                                alt={name}
                                className="h-6 w-6 rounded-sm lg:h-3.5 lg:w-3.5"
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

          <div className="px-0.5 text-[22px] font-semibold text-slate-400 lg:text-[10.5px]">
            经典参考（琴女 / 史密奇 / 通用前排）
          </div>
          {ITEM_BUILDS.map((build) => (
            <div
              key={build.role}
              className="rounded-xl border border-slate-800 bg-[#0C1322] p-3.5 lg:rounded-lg lg:p-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-1">
                <h4 className="text-[26px] font-bold text-[#F0E6D2] lg:text-xs">
                  {build.title}
                </h4>
                <span className="text-[20px] text-slate-400 lg:text-[10px]">
                  {build.subtitle}
                </span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2 lg:mt-2 lg:gap-1.5">
                {build.coreItems.map((name) => {
                  const item = ITEM_BY_NAME.get(name);
                  return (
                    <div
                      key={name}
                      className="flex items-center gap-1.5 rounded-md border border-[#C8AA6E]/40 bg-slate-900 px-2.5 py-1.5 text-[20px] font-medium text-slate-100 lg:gap-1 lg:px-1.5 lg:py-1 lg:text-[10px]"
                    >
                      {item && (
                        <img
                          src={item.iconUrl}
                          alt={name}
                          className="h-6 w-6 rounded-sm lg:h-4 lg:w-4"
                        />
                      )}
                      {name}
                    </div>
                  );
                })}
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[20px] text-slate-400 lg:mt-1.5 lg:gap-1 lg:text-[10px]">
                <span>替代：</span>
                {build.altItems.map((name) => (
                  <span
                    key={name}
                    className="rounded bg-slate-800/80 px-2.5 py-0.5 text-slate-300 lg:px-1.5"
                  >
                    {name}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-[20px] leading-relaxed text-slate-400 lg:mt-1.5 lg:text-[10px]">
                {build.note}
              </p>
            </div>
          ))}
        </div>
      )}

      {effectiveTab === 'augments' && (
        <div className="space-y-3 lg:space-y-2.5">
          {AUGMENT_TIPS.map((a) => (
            <div
              key={a.category}
              className="rounded-xl border border-slate-800 bg-[#0C1322] p-3.5 lg:rounded-lg lg:p-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[26px] font-bold text-[#F0E6D2] lg:text-xs">
                  {a.category}
                </span>
                <span className="rounded bg-amber-500/20 px-2.5 py-0.5 text-[20px] font-bold text-amber-300 lg:px-1.5 lg:text-[10px]">
                  {a.priority}
                </span>
              </div>
              <p className="mt-2 text-[22px] leading-relaxed text-slate-300 lg:mt-1.5 lg:text-[11px]">
                {a.examples}
              </p>
            </div>
          ))}
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/15 p-3.5 text-[22px] leading-relaxed text-emerald-100/90 lg:rounded-lg lg:p-2.5 lg:text-[11px]">
            <b>核心原则：</b>这套【合奏 107】属于顶级运营九五，前两个海克斯至少拿 1 个经济/经验类，否则 5 阶段很难顺利上 10 级解锁琴女！
          </div>
        </div>
      )}
    </aside>
  );
}
