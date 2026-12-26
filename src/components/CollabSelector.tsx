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
      {/* Compact Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center gap-1.5 rounded-lg border border-[#C8AA6E]/45 bg-[#C8AA6E]/10 px-2.5 py-1.5 text-xs font-bold text-[#F0E6D2] hover:bg-[#C8AA6E]/20 transition"
          >
            <Sparkles className="h-3.5 w-3.5 text-fuchsia-400" />
            本局合奏弈子 ({selectedIds.length}/6)
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          {/* Fixed Sona slot */}
          <div
            className="flex items-center gap-1.5 rounded-full p-[1.5px] prismatic-border"
            title="娑娜（7费）每局固定自带【合奏】羁绊"
          >
            <div className="flex items-center gap-1.5 rounded-full bg-[#0D1322] py-0.5 pl-0.5 pr-2">
              <img
                src={SONA.avatarUrl}
                alt={SONA.name}
                className="h-6 w-6 rounded-full object-cover"
              />
              <span className="text-[11px] font-bold text-pink-200">娑娜</span>
              <span className="text-[9px] text-cyan-300">固定</span>
            </div>
          </div>

          {/* Selected collab slots */}
          <div className="flex flex-wrap items-center gap-1.5">
            {selectedChamps.map((champ) => (
              <button
                key={champ.id}
                type="button"
                onClick={() => toggleChampion(champ.id)}
                className={`group flex items-center gap-1.5 rounded-full border ${getCostBorderClass(
                  champ.cost
                )} bg-slate-900/90 py-0.5 pl-0.5 pr-2 text-xs transition hover:bg-rose-950/50`}
                title={`点击移除 ${champ.name}（${champ.cost}费 · ${champ.traits.join('/')}）`}
              >
                <img
                  src={champ.avatarUrl}
                  alt={champ.name}
                  className="h-6 w-6 rounded-full object-cover"
                />
                <span className="text-[11px] font-medium text-slate-100">
                  {champ.name}
                </span>
                <X className="h-3 w-3 text-slate-500 group-hover:text-rose-400" />
              </button>
            ))}
            {selectedIds.length < 6 && (
              <button
                type="button"
                onClick={() => setExpanded(true)}
                className="rounded-full border border-dashed border-slate-600 px-2.5 py-1 text-[11px] text-slate-400 hover:border-[#C8AA6E]/60 hover:text-[#F0E6D2] transition"
              >
                + 选择合奏牌
              </button>
            )}
          </div>
        </div>

        {/* Diagnosis Pill + Quick Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${paceBadgeClass}`}
          >
            {diagnosis.paceLabel}
          </span>
          <span className="text-[11px] text-slate-400 hidden xl:inline">
            最快3合奏：<b className="text-slate-200">{diagnosis.earliestCollab3}</b> ·
            前排 {diagnosis.frontlineCount} / 后排 {diagnosis.backlineCount}
          </span>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-[#C8AA6E]/60 transition"
          >
            {expanded ? '收起选择器' : '修改合奏 / 预设'}
          </button>
        </div>
      </div>

      {/* Expandable Diagnosis summary bar when collapsed */}
      {!expanded && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-800/80 bg-[#0B111E]/70 px-4 py-1.5 text-[11px] text-slate-400">
          <span className="text-slate-300">{diagnosis.summary}</span>
          {diagnosis.sharedTraits.length > 0 && (
            <span className="text-amber-300/90">
              天然羁绊重叠：
              {diagnosis.sharedTraits.map((s) => `${s.name}(${s.count})`).join('、')}
            </span>
          )}
          {diagnosis.unlockableInPool.length > 0 && (
            <span className="flex items-center gap-1 text-purple-300">
              <Lock className="h-3 w-3" />
              合奏内解锁卡：
              {diagnosis.unlockableInPool.map((u) => u.champion.name).join('、')}
            </span>
          )}
        </div>
      )}

      {/* Expanded Team Planner Style Picker */}
      {expanded && (
        <div className="border-t border-[#C8AA6E]/20 bg-[#0B111F]/95 p-4">
          {/* Presets + Search + Actions */}
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap sm:overflow-visible">
              <span className="shrink-0 text-[11px] font-semibold text-slate-400 mr-1">
                预设：
              </span>
              {COLLAB_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.names)}
                  className="shrink-0 rounded-md border border-slate-700/90 bg-slate-800/70 px-2 py-1 text-[11px] text-slate-200 hover:border-[#C8AA6E] hover:text-[#F0E6D2] transition"
                  title={preset.desc}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:flex-initial">
                <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="搜索英雄/拼音/羁绊..."
                  className="w-full sm:w-44 rounded-lg border border-slate-700 bg-slate-900 py-1 pl-7 pr-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#C8AA6E] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={onSaveHistory}
                disabled={selectedIds.length === 0}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] text-slate-300 hover:border-cyan-500/60 hover:text-cyan-200 disabled:opacity-40 transition"
                title="保存当前合奏组合到历史记录"
              >
                <History className="h-3.5 w-3.5" />
                保存
              </button>
              <button
                type="button"
                onClick={() => onChangeSelectedIds([])}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] text-slate-400 hover:border-rose-500/60 hover:text-rose-300 transition"
              >
                <Trash2 className="h-3.5 w-3.5" />
                清空
              </button>
            </div>
          </div>

          {/* Local history row */}
          {history.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-500">最近记录：</span>
              {history.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => onApplyHistory(h.ids)}
                  className="rounded border border-cyan-500/25 bg-cyan-500/5 px-2 py-0.5 text-cyan-200/90 hover:bg-cyan-500/15 transition"
                >
                  {h.label}
                </button>
              ))}
            </div>
          )}

          {/* Cost-grouped Champion Grid (Team Planner style) */}
          <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
            {COSTS.map((cost) => {
              const list = filteredByCost.get(cost) || [];
              if (list.length === 0) return null;
              return (
                <div key={cost} className="flex flex-col gap-1.5 sm:flex-row sm:items-start">
                  <div
                    className={`w-12 shrink-0 rounded px-1.5 py-0.5 text-center text-[11px] font-bold sm:mt-1 ${getCostBgClass(
                      cost
                    )}`}
                  >
                    {cost} 费
                  </div>
                  <div className="grid flex-1 grid-cols-2 gap-1.5 sm:flex sm:flex-wrap">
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
                          className={`group relative flex items-center gap-1.5 rounded-lg border px-1.5 py-1 text-left transition ${
                            active
                              ? 'border-fuchsia-400 bg-fuchsia-500/20 shadow-[0_0_12px_rgba(232,121,249,0.3)]'
                              : `${getCostBorderClass(
                                  champ.cost
                                )} bg-slate-900/80 hover:bg-slate-800`
                          } ${disabled ? 'opacity-35 cursor-not-allowed' : ''}`}
                        >
                          <div className="relative">
                            <img
                              src={champ.avatarUrl}
                              alt={champ.name}
                              className="h-8 w-8 rounded-md object-cover"
                              loading="lazy"
                            />
                            {unlock && (
                              <span
                                className="absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-purple-600 text-white shadow"
                                title={unlock.condition}
                              >
                                <Lock className="h-2 w-2" />
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 pr-0.5">
                            <div
                              className={`text-[11px] font-semibold leading-tight ${
                                active ? 'text-fuchsia-200' : 'text-slate-100'
                              }`}
                            >
                              {champ.name}
                            </div>
                            <div className="flex items-center gap-1 text-[9px] text-slate-400 leading-tight mt-0.5">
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
