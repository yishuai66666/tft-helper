import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Lock, RotateCcw, Search, Shield, Swords, X } from 'lucide-react';
import { CHAMPIONS, CHAMPION_BY_ID } from '../data/dataset';
import { buildMetaStrengthIndex } from '../data/metaStatsService';
import { CHAMPION_ALIASES } from '../data/s19Meta';
import type { Champion, CompCoreSummary, MetaStatsSnapshot, StageKey } from '../engine/types';
import { isMeleeCarryChampion, isTankChampion } from '../engine/damageUtils';
import { getCostBorderClass, getCostTextColor } from './uiUtils';

interface CoreEquipBarProps {
  stageKey: StageKey;
  coreSummary?: CompCoreSummary;
  coreCarryIds: string[];
  coreTankIds: string[];
  metaStats: MetaStatsSnapshot;
  onChangeCoreCarryIds: (ids: string[]) => void;
  onChangeCoreTankIds: (ids: string[]) => void;
}

type SlotTarget = {
  kind: 'carry' | 'tank';
  index: 0 | 1;
  label: string;
};

export function CoreEquipBar({
  stageKey,
  coreSummary,
  coreCarryIds,
  coreTankIds,
  metaStats,
  onChangeCoreCarryIds,
  onChangeCoreTankIds,
}: CoreEquipBarProps) {
  const [editingSlot, setEditingSlot] = useState<SlotTarget | null>(null);
  const [query, setQuery] = useState('');
  const [mobileExpanded, setMobileExpanded] = useState(false);

  const metaIndex = useMemo(() => buildMetaStrengthIndex(metaStats), [metaStats]);

  const hasPinned = coreCarryIds.length > 0 || coreTankIds.length > 0;
  const hasFiveCostPinnedAtLv8 =
    stageKey === 'lv8' &&
    [...coreCarryIds, ...coreTankIds].some((id) => (CHAMPION_BY_ID.get(id)?.cost || 0) >= 5);

  const slots: Array<{
    kind: 'carry' | 'tank';
    index: 0 | 1;
    label: string;
    shortLabel: string;
    champion: Champion | null;
    isPinned: boolean;
    accentClass: string;
  }> = [
    {
      kind: 'carry',
      index: 0,
      label: '主C位',
      shortLabel: '主C',
      champion: (coreCarryIds[0] && CHAMPION_BY_ID.get(coreCarryIds[0])) || coreSummary?.coreCarries?.[0] || null,
      isPinned: Boolean(coreCarryIds[0]),
      accentClass: 'border-fuchsia-500/45 bg-fuchsia-950/20 text-fuchsia-200',
    },
    {
      kind: 'carry',
      index: 1,
      label: '副C位',
      shortLabel: '副C',
      champion: (coreCarryIds[1] && CHAMPION_BY_ID.get(coreCarryIds[1])) || coreSummary?.coreCarries?.[1] || null,
      isPinned: Boolean(coreCarryIds[1]),
      accentClass: 'border-sky-500/45 bg-sky-950/20 text-sky-200',
    },
    {
      kind: 'tank',
      index: 0,
      label: '主坦位',
      shortLabel: '主坦',
      champion: (coreTankIds[0] && CHAMPION_BY_ID.get(coreTankIds[0])) || coreSummary?.coreTanks?.[0] || null,
      isPinned: Boolean(coreTankIds[0]),
      accentClass: 'border-amber-500/45 bg-amber-950/20 text-amber-200',
    },
    {
      kind: 'tank',
      index: 1,
      label: '副坦位',
      shortLabel: '副坦',
      champion: (coreTankIds[1] && CHAMPION_BY_ID.get(coreTankIds[1])) || coreSummary?.coreTanks?.[1] || null,
      isPinned: Boolean(coreTankIds[1]),
      accentClass: 'border-orange-500/45 bg-orange-950/20 text-orange-200',
    },
  ];

  const candidates = useMemo(() => {
    if (!editingSlot) return [];
    const q = query.trim().toLowerCase();
    const otherIds = new Set(
      editingSlot.kind === 'carry'
        ? coreCarryIds.filter((_, i) => i !== editingSlot.index)
        : coreTankIds.filter((_, i) => i !== editingSlot.index)
    );

    return CHAMPIONS.filter((c) => {
      if (c.cost < 3 || c.name === '纳什男爵') return false;
      if (editingSlot.kind === 'tank' && !isTankChampion(c)) return false;
      if (editingSlot.kind === 'carry' && isTankChampion(c)) return false;
      if (otherIds.has(c.id)) return false;
      if (!q) return true;
      const alias = (CHAMPION_ALIASES[c.name] || '').toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.enName.toLowerCase().includes(q) ||
        alias.includes(q) ||
        c.traits.some((t) => t.toLowerCase().includes(q))
      );
    }).sort((a, b) => {
      const avgA = metaIndex.unitStatMap.get(a.id)?.smoothedAvg ?? 4.8;
      const avgB = metaIndex.unitStatMap.get(b.id)?.smoothedAvg ?? 4.8;
      if (b.cost >= 4 && a.cost < 4) return 1;
      if (a.cost >= 4 && b.cost < 4) return -1;
      // 主C候选优先远程输出，降低以永恩为首的近战战士被推荐为主C
      if (editingSlot.kind === 'carry') {
        const aMelee = isMeleeCarryChampion(a);
        const bMelee = isMeleeCarryChampion(b);
        if (aMelee !== bMelee) return aMelee ? 1 : -1;
      }
      return avgA - avgB;
    });
  }, [editingSlot, query, coreCarryIds, coreTankIds, metaIndex]);

  const applyPick = (champ: Champion | null) => {
    if (!editingSlot) return;
    if (editingSlot.kind === 'carry') {
      const next = [...coreCarryIds];
      if (champ) {
        next[editingSlot.index] = champ.id;
      } else {
        next.splice(editingSlot.index, 1);
      }
      onChangeCoreCarryIds(next.filter(Boolean).slice(0, 2));
    } else {
      const next = [...coreTankIds];
      if (champ) {
        next[editingSlot.index] = champ.id;
      } else {
        next.splice(editingSlot.index, 1);
      }
      onChangeCoreTankIds(next.filter(Boolean).slice(0, 2));
    }
    setEditingSlot(null);
    setQuery('');
  };

  const slotsGrid = (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-1.5">
      {slots.map((slot) => {
        const stat = slot.champion ? metaIndex.unitStatMap.get(slot.champion.id) : undefined;
        return (
          <button
            key={`${slot.kind}-${slot.index}`}
            type="button"
            onClick={() => {
              setEditingSlot({ kind: slot.kind, index: slot.index, label: slot.label });
              setQuery('');
            }}
            className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition hover:brightness-110 active:scale-[0.98] lg:gap-2 lg:rounded-lg lg:px-2 lg:py-1.5 ${slot.accentClass}`}
          >
            <div className="relative shrink-0">
              {slot.champion ? (
                <img
                  src={slot.champion.avatarUrl}
                  alt={slot.champion.name}
                  className={`h-14 w-14 rounded-lg border-2 object-cover lg:h-8 lg:w-8 lg:rounded-md lg:border ${getCostBorderClass(
                    slot.champion.cost
                  )}`}
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-dashed border-slate-600 bg-slate-900/60 text-[26px] text-slate-500 lg:h-8 lg:w-8 lg:rounded-md lg:text-[10px]">
                  +
                </div>
              )}
              {slot.isPinned && (
                <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#C8AA6E] text-slate-950 shadow lg:h-3.5 lg:w-3.5">
                  <Lock className="h-3 w-3 lg:h-2 lg:w-2" />
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2 lg:gap-1">
                <span className="text-[20px] font-bold opacity-90 lg:text-[9.5px]">{slot.shortLabel}</span>
                <span className="text-[20px] text-slate-400 lg:text-[9px]">
                  {slot.isPinned ? '已锁定' : '自动'}
                </span>
              </div>
              <div className="truncate text-[28px] font-bold leading-tight text-white lg:text-[11px]">
                {slot.champion ? slot.champion.name : '点击选择'}
              </div>
              {slot.champion && (
                <div className="mt-0.5 truncate text-[22px] leading-tight text-slate-300 lg:text-[9px] lg:text-slate-400">
                  <span className={getCostTextColor(slot.champion.cost)}>
                    {slot.champion.cost}G
                  </span>
                  {stat ? ` · 均${stat.avgPlace.toFixed(2)}` : ''}
                </div>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <section className="gold-panel rounded-xl px-3 py-3 lg:py-2.5">
        {/* Mobile collapsible 2-row summary bar */}
        <button
          type="button"
          onClick={() => setMobileExpanded((v) => !v)}
          aria-expanded={mobileExpanded}
          className="flex w-full flex-col gap-2 text-left lg:hidden"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="flex shrink-0 items-center gap-2 text-[26px] font-bold leading-tight text-[#F0E6D2]">
              <Swords className="h-6 w-6 text-fuchsia-300" />
              核心定阵
            </span>
            <span className="flex shrink-0 items-center gap-1 text-[24px] text-slate-300">
              {mobileExpanded ? '收起' : '展开'}
              {mobileExpanded ? (
                <ChevronUp className="h-6 w-6" />
              ) : (
                <ChevronDown className="h-6 w-6" />
              )}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {slots.map((s) =>
              s.champion ? (
                <img
                  key={`${s.kind}-${s.index}`}
                  src={s.champion.avatarUrl}
                  alt={s.champion.name}
                  className={`h-12 w-12 shrink-0 rounded-full border-2 object-cover ${getCostBorderClass(
                    s.champion.cost
                  )}`}
                />
              ) : null
            )}
          </div>
        </button>

        {/* Desktop header (always visible) */}
        <div className="mb-2 hidden flex-wrap items-center justify-between gap-1.5 lg:flex">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="flex items-center gap-1 text-[11px] font-bold text-[#F0E6D2]">
              <Swords className="h-3.5 w-3.5 text-fuchsia-300" />
              <Shield className="h-3.5 w-3.5 text-amber-300 -ml-0.5" />
              核心定阵（锁定双C/双坦）
            </span>
            {coreSummary?.coreBuffedTraits && coreSummary.coreBuffedTraits.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                {coreSummary.coreBuffedTraits.slice(0, 5).map((t) => (
                  <span
                    key={t}
                    className="rounded border border-cyan-500/30 bg-cyan-950/30 px-1.5 py-0 text-[9.5px] font-medium text-cyan-200"
                  >
                    {t}
                  </span>
                ))}
              </div>
            )}
          </div>

          {hasPinned && (
            <button
              type="button"
              onClick={() => {
                onChangeCoreCarryIds([]);
                onChangeCoreTankIds([]);
              }}
              className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-[10px] text-slate-300 transition hover:border-amber-400/60 hover:text-amber-200"
            >
              <RotateCcw className="h-3 w-3" />
              重置自动
            </button>
          )}
        </div>

        {/* Desktop slots (always expanded) */}
        <div className="hidden lg:block">{slotsGrid}</div>

        {/* Mobile slots (only when expanded) */}
        {mobileExpanded && (
          <div className="mt-3 space-y-2.5 lg:hidden">
            {hasPinned && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    onChangeCoreCarryIds([]);
                    onChangeCoreTankIds([]);
                  }}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-2 text-[22px] text-slate-200 hover:border-amber-400/60"
                >
                  <RotateCcw className="h-5 w-5" />
                  重置自动
                </button>
              </div>
            )}
            {slotsGrid}
          </div>
        )}

        {hasFiveCostPinnedAtLv8 && (
          <p className="mt-2 text-[20px] text-amber-300/90 lg:mt-1.5 lg:text-[10px]">
            提示：已锁定的 5 费核心卡将在 9/10 级阶段自动锁定生效，8 级仍严格遵循商店概率不硬塞 5 费。
          </p>
        )}
      </section>

      {editingSlot && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setEditingSlot(null)}
        >
          <div
            className="gold-panel flex max-h-[88vh] w-full max-w-xl flex-col rounded-t-2xl p-4 sm:rounded-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-start justify-between gap-2 lg:mb-2.5">
              <div>
                <h3 className="text-[28px] font-bold leading-snug text-[#F0E6D2] lg:text-sm">
                  锁定 {editingSlot.label}（围绕核心搭配羁绊）
                </h3>
                <p className="mt-0.5 text-[22px] text-slate-400 lg:text-[11px]">
                  按当前版本 MetaTFT 平均排名排序，优先推荐 4/5 费强势卡
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="shrink-0 rounded-lg border border-slate-700 p-2.5 text-slate-400 hover:text-white lg:p-1.5"
              >
                <X className="h-6 w-6 lg:h-4 lg:w-4" />
              </button>
            </div>

            <div className="mb-3 flex flex-wrap items-center gap-2 lg:mb-2.5 lg:flex-nowrap">
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500 lg:left-2.5 lg:h-3.5 lg:w-3.5" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="搜索英雄/拼音/羁绊..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 py-2.5 pl-10 pr-3 text-[24px] text-slate-100 focus:border-[#C8AA6E] focus:outline-none lg:py-1.5 lg:pl-8 lg:text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => applyPick(null)}
                className="shrink-0 rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-[24px] text-slate-200 hover:border-rose-400/60 hover:text-rose-200 lg:px-2.5 lg:py-1.5 lg:text-xs"
              >
                设为自动
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3 lg:gap-1.5">
              {candidates.map((cand) => {
                const st = metaIndex.unitStatMap.get(cand.id);
                return (
                  <button
                    key={cand.id}
                    type="button"
                    onClick={() => applyPick(cand)}
                    className={`flex items-center gap-3 rounded-xl border bg-slate-900/80 p-2.5 text-left transition hover:bg-slate-800 lg:gap-2 lg:rounded-lg lg:p-1.5 ${getCostBorderClass(
                      cand.cost
                    )}`}
                  >
                    <img
                      src={cand.avatarUrl}
                      alt={cand.name}
                      className="h-14 w-14 shrink-0 rounded-lg object-cover lg:h-9 lg:w-9 lg:rounded"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate text-[26px] font-semibold text-white lg:text-xs">
                          {cand.name}
                        </span>
                        {st && (
                          <span className="shrink-0 text-[20px] font-bold text-cyan-300 lg:text-[9.5px]">
                            {st.avgPlace.toFixed(2)}
                          </span>
                        )}
                      </div>
                      <div className="truncate text-[20px] text-slate-400 lg:text-[10px]">
                        {cand.cost}G · {cand.traits.slice(0, 2).join('/')}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
