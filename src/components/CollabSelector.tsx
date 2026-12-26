import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  History,
  Lock,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CHAMPION_BY_ID,
  PLAYABLE_COLLAB_CANDIDATES,
  SONA,
} from '../data/dataset';
import {
  CHAMPION_ALIASES,
  COLLAB_PRESETS,
  UNLOCK_CONDITIONS,
} from '../data/s19Meta';
import type { Champion, CollabDiagnosis } from '../engine/types';
import { getCostBgClass, getCostBorderClass, getCostTextColor } from './uiUtils';

interface HistoryEntry {
  id: string;
  label: string;
  ids: string[];
  savedAt: string;
}

interface CollabSelectorProps {
  selectedIds: string[];
  onChangeSelectedIds: (ids: string[]) => void;
  diagnosis: CollabDiagnosis;
  history: HistoryEntry[];
  onSaveHistory: () => void;
  onApplyHistory: (ids: string[]) => void;
}

const COSTS = [1, 2, 3, 4, 5];

export function CollabSelector({
  selectedIds,
  onChangeSelectedIds,
  diagnosis,
  history,
  onSaveHistory,
  onApplyHistory,
}: CollabSelectorProps) {
  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState('');

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedChamps = useMemo(
    () =>
      selectedIds
        .map((id) => CHAMPION_BY_ID.get(id))
        .filter((c): c is Champion => Boolean(c)),
    [selectedIds]
  );

  const filteredByCost = useMemo(() => {
    const q = search.trim().toLowerCase();
    const map = new Map<number, Champion[]>();
    for (const c of COSTS) map.set(c, []);

    for (const champ of PLAYABLE_COLLAB_CANDIDATES) {
      if (q) {
        const alias = (CHAMPION_ALIASES[champ.name] || '').toLowerCase();
        const hit =
          champ.name.toLowerCase().includes(q) ||
          champ.enName.toLowerCase().includes(q) ||
          alias.includes(q) ||
          champ.traits.some((t) => t.toLowerCase().includes(q));
        if (!hit) continue;
      }
      const list = map.get(champ.cost);
      if (list) list.push(champ);
    }
    return map;
  }, [search]);

  const toggleChampion = (id: string) => {
    if (selectedSet.has(id)) {
      onChangeSelectedIds(selectedIds.filter((x) => x !== id));
    } else if (selectedIds.length < 6) {
      onChangeSelectedIds([...selectedIds, id]);
    }
  };

  const applyPreset = (names: string[]) => {
    const ids = names
      .map((name) =>
        PLAYABLE_COLLAB_CANDIDATES.find((c) => c.name === name)?.id
      )
      .filter((x): x is string => Boolean(x));
    onChangeSelectedIds(ids);
  };

  const paceBadgeClass =
    diagnosis.paceRating === 'smooth'
      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
      : diagnosis.paceRating === 'greedy'
      ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
      : 'border-sky-500/50 bg-sky-500/15 text-sky-300';

  return (
    <section className="gold-panel rounded-xl overflow-hidden">
      {/* Collapsed summary: 2 tidy rows on mobile, 1 row on desktop */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full flex-col gap-2.5 px-3 py-3 text-left transition hover:bg-white/[0.02] sm:px-4 lg:flex-row lg:items-center lg:py-2.5"
      >
        {/* Mobile top row / desktop left + right split */}
        <div className="flex w-full items-center justify-between gap-2 lg:w-auto lg:shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="h-6 w-6 shrink-0 text-fuchsia-400 lg:h-4 lg:w-4" />
            <span className="shrink-0 text-[28px] font-bold leading-tight text-[#F0E6D2] lg:text-[13px]">
              合奏 <span className="text-[#C8AA6E]">{selectedIds.length}/6</span>
            </span>
          </div>
          <div className="flex items-center gap-2 lg:hidden">
            <span
              className={`shrink-0 rounded-full border px-3 py-0.5 text-[22px] font-semibold ${paceBadgeClass}`}
            >
              {diagnosis.paceLabel}
            </span>
            <span className="flex shrink-0 items-center gap-0.5 text-[24px] text-slate-300">
              {expanded ? '收起' : '修改'}
              {expanded ? (
                <ChevronUp className="h-6 w-6" />
              ) : (
                <ChevronDown className="h-6 w-6" />
              )}
            </span>
          </div>
        </div>

        <span className="flex min-w-0 flex-wrap items-center gap-1.5 lg:flex-1 lg:flex-nowrap lg:gap-0 lg:-space-x-1.5 lg:overflow-hidden">
          <img
            src={SONA.avatarUrl}
            alt={SONA.name}
            className="h-11 w-11 shrink-0 rounded-full border-2 border-pink-400 object-cover lg:h-7 lg:w-7"
          />
          {selectedChamps.map((champ) => (
            <img
              key={champ.id}
              src={champ.avatarUrl}
              alt={champ.name}
              className={`h-11 w-11 shrink-0 rounded-full border-2 object-cover lg:h-7 lg:w-7 ${getCostBorderClass(
                champ.cost
              )}`}
            />
          ))}
          {selectedIds.length === 0 && (
            <span className="pl-2 text-[24px] text-slate-400 lg:pl-3 lg:text-[12px] lg:text-slate-500">
              点击选择合奏牌
            </span>
          )}
        </span>

        <div className="hidden lg:flex shrink-0 items-center gap-2.5">
          <span
            className={`shrink-0 rounded-full border px-2 py-0.5 text-[12px] font-semibold ${paceBadgeClass}`}
          >
            {diagnosis.paceLabel}
          </span>
          <span className="flex shrink-0 items-center gap-0.5 text-[12px] text-slate-400">
            {expanded ? '收起' : '修改'}
            {expanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </span>
        </div>
      </button>

      {/* Expanded Team Planner Style Picker */}
      {expanded && (
        <div className="border-t border-[#C8AA6E]/20 bg-[#0B111F]/95 p-3 sm:p-4">
          <div className="mb-3 flex flex-wrap items-center gap-2 lg:gap-1.5">
            <span className="flex items-center gap-2 rounded-full border border-pink-400/60 bg-[#0D1322] py-1 pl-1 pr-3 text-[24px] font-bold text-pink-200 lg:gap-1 lg:py-0.5 lg:pl-0.5 lg:pr-2 lg:text-[12px]">
              <img src={SONA.avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover lg:h-6 lg:w-6" />
              娑娜
              <span className="text-[20px] font-normal text-cyan-300 lg:text-[10px]">固定</span>
            </span>
            {selectedChamps.map((champ) => (
              <button
                key={champ.id}
                type="button"
                onClick={() => toggleChampion(champ.id)}
                title={`移除 ${champ.name}`}
                className={`group flex items-center gap-2 rounded-full border ${getCostBorderClass(
                  champ.cost
                )} bg-slate-900/90 py-1 pl-1 pr-3 text-[24px] font-medium text-slate-100 transition hover:bg-rose-950/50 lg:gap-1 lg:py-0.5 lg:pl-0.5 lg:pr-2 lg:text-[12px]`}
              >
                <img src={champ.avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover lg:h-6 lg:w-6" />
                {champ.name}
                <X className="h-5 w-5 text-slate-400 group-hover:text-rose-400 lg:h-3 lg:w-3 lg:text-slate-500" />
              </button>
            ))}
          </div>

          {diagnosis.unlockableInPool.length > 0 && (
            <p className="mb-3 flex items-center gap-1.5 text-[22px] text-purple-300 lg:gap-1 lg:text-[12px]">
              <Lock className="h-5 w-5 shrink-0 lg:h-3 lg:w-3" />
              含解锁卡：{diagnosis.unlockableInPool.map((u) => u.champion.name).join('、')}
            </p>
          )}

          {/* Presets + Search + Actions */}
          <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between lg:gap-2">
            <div className="flex flex-wrap items-center gap-2 lg:gap-1.5">
              <span className="shrink-0 text-[24px] font-semibold text-slate-300 lg:text-[11px] lg:text-slate-400">
                预设：
              </span>
              {COLLAB_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.names)}
                  className="shrink-0 rounded-lg border border-slate-700/90 bg-slate-800/70 px-3.5 py-2 text-[24px] text-slate-200 transition hover:border-[#C8AA6E] hover:text-[#F0E6D2] lg:rounded-md lg:px-2 lg:py-1 lg:text-[11px]"
                  title={preset.desc}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-auto sm:flex-initial">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500 lg:left-2 lg:h-3.5 lg:w-3.5" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="搜索英雄/拼音/羁绊..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 py-2.5 pl-10 pr-3 text-[24px] text-slate-100 placeholder:text-slate-500 focus:border-[#C8AA6E] focus:outline-none sm:w-64 lg:w-44 lg:py-1 lg:pl-7 lg:pr-2 lg:text-xs"
                />
              </div>
              <button
                type="button"
                onClick={onSaveHistory}
                disabled={selectedIds.length === 0}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-[24px] text-slate-200 transition hover:border-cyan-500/60 hover:text-cyan-200 disabled:opacity-40 sm:flex-initial lg:gap-1 lg:px-2 lg:py-1 lg:text-[11px] lg:text-slate-300"
                title="保存当前合奏组合到历史记录"
              >
                <History className="h-5 w-5 lg:h-3.5 lg:w-3.5" />
                保存
              </button>
              <button
                type="button"
                onClick={() => onChangeSelectedIds([])}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-[24px] text-slate-300 transition hover:border-rose-500/60 hover:text-rose-300 sm:flex-initial lg:gap-1 lg:px-2 lg:py-1 lg:text-[11px] lg:text-slate-400"
              >
                <Trash2 className="h-5 w-5 lg:h-3.5 lg:w-3.5" />
                清空
              </button>
            </div>
          </div>

          {/* Local history row */}
          {history.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-2 text-[22px] lg:gap-1.5 lg:text-[11px]">
              <span className="text-slate-400 lg:text-slate-500">最近记录：</span>
              {history.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => onApplyHistory(h.ids)}
                  className="rounded border border-cyan-500/25 bg-cyan-500/5 px-3 py-1 text-cyan-200/90 transition hover:bg-cyan-500/15 lg:px-2 lg:py-0.5"
                >
                  {h.label}
                </button>
              ))}
            </div>
          )}

          {/* Cost-grouped Champion Grid */}
          <div className="max-h-[460px] space-y-3 overflow-y-auto pr-1 lg:max-h-[360px] lg:space-y-2.5">
            {COSTS.map((cost) => {
              const list = filteredByCost.get(cost) || [];
              if (list.length === 0) return null;
              return (
                <div key={cost} className="flex flex-col gap-2 sm:flex-row sm:items-start lg:gap-1.5">
                  <div
                    className={`w-full shrink-0 rounded-lg px-2 py-1.5 text-center text-[26px] font-bold sm:mt-1 sm:w-20 lg:w-12 lg:rounded lg:px-1.5 lg:py-0.5 lg:text-[11px] ${getCostBgClass(
                      cost
                    )}`}
                  >
                    {cost} 费
                  </div>
                  <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2 lg:flex lg:flex-wrap lg:gap-1.5">
                    {list.map((champ) => {
                      const active = selectedSet.has(champ.id);
                      const disabled = !active && selectedIds.length >= 6;
                      const unlock = UNLOCK_CONDITIONS[champ.name];
                      return (
                        <button
                          key={champ.id}
                          type="button"
                          onClick={() => toggleChampion(champ.id)}
                          disabled={disabled}
                          title={`${champ.name} (${champ.cost}费)\n羁绊：${champ.traits.join(
                            ' / '
                          )}\n定位：${champ.role}${
                            unlock ? `\n解锁：${unlock.condition}` : ''
                          }`}
                          className={`group relative flex items-center gap-3 rounded-xl border px-3 py-2 text-left transition lg:gap-1.5 lg:rounded-lg lg:px-1.5 lg:py-1 ${
                            active
                              ? 'border-fuchsia-400 bg-fuchsia-500/20 shadow-[0_0_12px_rgba(232,121,249,0.3)]'
                              : `${getCostBorderClass(
                                  champ.cost
                                )} bg-slate-900/80 hover:bg-slate-800`
                          } ${disabled ? 'cursor-not-allowed opacity-35' : ''}`}
                        >
                          <div className="relative shrink-0">
                            <img
                              src={champ.avatarUrl}
                              alt={champ.name}
                              className="h-14 w-14 rounded-lg object-cover lg:h-8 lg:w-8 lg:rounded-md"
                              loading="lazy"
                            />
                            {unlock && (
                              <span
                                className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-purple-600 text-white shadow lg:h-3.5 lg:w-3.5"
                                title={unlock.condition}
                              >
                                <Lock className="h-3 w-3 lg:h-2 lg:w-2" />
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 pr-0.5">
                            <div
                              className={`truncate text-[26px] font-semibold leading-tight lg:text-[11px] ${
                                active ? 'text-fuchsia-200' : 'text-slate-100'
                              }`}
                            >
                              {champ.name}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1 truncate text-[20px] leading-tight text-slate-400 lg:text-[9px]">
                              <span className={getCostTextColor(champ.cost)}>
                                {champ.traits[0]}
                              </span>
                              {champ.traits[1] && <span>·{champ.traits[1]}</span>}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
