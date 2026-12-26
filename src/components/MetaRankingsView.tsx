import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Flame,
  RefreshCw,
  Search,
  Shield,
  Swords,
  Trophy,
} from 'lucide-react';
import { CHAMPION_BY_ID, ITEM_BY_NAME, TRAIT_BY_NAME } from '../data/dataset';
import type { MetaCompRanking, MetaStatsSnapshot, MetaTier } from '../engine/types';
import { getCostBorderClass } from './uiUtils';

interface MetaRankingsViewProps {
  metaStats: MetaStatsSnapshot;
  isRefreshing: boolean;
  refreshError: string | null;
  onRefresh: () => void;
  onApplyCoreFromComp: (comp: MetaCompRanking) => void;
  onPinUnitAsCore: (unitId: string, kind: 'carry' | 'tank') => void;
}

function getTierBadgeClass(tier: MetaTier): string {
  switch (tier) {
    case 'S':
      return 'bg-gradient-to-br from-rose-500 to-amber-500 text-white shadow-[0_0_12px_rgba(244,63,94,0.35)]';
    case 'A':
      return 'bg-gradient-to-br from-amber-400 to-yellow-600 text-slate-950';
    case 'B':
      return 'bg-sky-600/80 text-white';
    default:
      return 'bg-slate-700 text-slate-200';
  }
}

export function MetaRankingsView({
  metaStats,
  isRefreshing,
  refreshError,
  onRefresh,
  onApplyCoreFromComp,
  onPinUnitAsCore,
}: MetaRankingsViewProps) {
  const [subTab, setSubTab] = useState<'comps' | 'traits' | 'units'>('comps');
  const [tierFilter, setTierFilter] = useState<'ALL' | MetaTier>('ALL');
  const [unitCostFilter, setUnitCostFilter] = useState<number>(0);
  const [unitRoleFilter, setUnitRoleFilter] = useState<'all' | 'tank' | 'carry'>('all');
  const [query, setQuery] = useState('');

  const formattedTime = useMemo(() => {
    try {
      const d = new Date(metaStats.updatedAt);
      return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(
        d.getMinutes()
      ).padStart(2, '0')}`;
    } catch {
      return metaStats.updatedAt;
    }
  }, [metaStats.updatedAt]);

  const filteredComps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return metaStats.compRankings.filter((c) => {
      if (tierFilter !== 'ALL' && c.tier !== tierFilter) return false;
      if (!q) return true;
      const unitNames = c.unitIds
        .map((id) => CHAMPION_BY_ID.get(id)?.name || '')
        .join(' ')
        .toLowerCase();
      const traitNames = c.traits.map((t) => t.name).join(' ').toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        unitNames.includes(q) ||
        traitNames.includes(q)
      );
    });
  }, [metaStats.compRankings, tierFilter, query]);

  const filteredTraits = useMemo(() => {
    const q = query.trim().toLowerCase();
    return metaStats.traitStats.filter((t) => {
      if (tierFilter !== 'ALL' && t.tier !== tierFilter) return false;
      if (!q) return true;
      return t.traitName.toLowerCase().includes(q);
    });
  }, [metaStats.traitStats, tierFilter, query]);

  const filteredUnits = useMemo(() => {
    const q = query.trim().toLowerCase();
    return metaStats.unitStats.filter((u) => {
      if (tierFilter !== 'ALL' && u.tier !== tierFilter) return false;
      if (unitCostFilter > 0 && u.cost !== unitCostFilter) return false;
      const champ = CHAMPION_BY_ID.get(u.unitId);
      const isTank = Boolean(champ && (champ.role.includes('坦克') || champ.name === '努努和威朗普'));
      if (unitRoleFilter === 'tank' && !isTank) return false;
      if (unitRoleFilter === 'carry' && isTank) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        (champ?.traits.some((t) => t.toLowerCase().includes(q)) ?? false)
      );
    });
  }, [metaStats.unitStats, tierFilter, unitCostFilter, unitRoleFilter, query]);

  return (
    <div className="flex flex-col gap-3">
      {/* Status Header */}
      <section className="gold-panel flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#F0E6D2]">
              <Trophy className="h-4 w-4 text-amber-400" />
              版本强度排行 · {metaStats.season} v{metaStats.patch}
            </h2>
            <span className="rounded border border-cyan-500/30 bg-cyan-950/30 px-1.5 py-0.5 text-[10px] text-cyan-200">
              {metaStats.source}
            </span>
          </div>
          <p className="mt-0.5 text-[10.5px] text-slate-400">
            样本：{Math.round(metaStats.totalSampleGames / 10000)}万+ 场次 · 更新：{formattedTime} · 均排采用贝叶斯平滑过滤小样本噪点
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="flex shrink-0 items-center gap-1.5 rounded-lg border border-[#C8AA6E]/55 bg-[#C8AA6E]/15 px-3 py-1.5 text-xs font-semibold text-[#F0E6D2] hover:bg-[#C8AA6E]/25 disabled:opacity-60 transition"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          {isRefreshing ? '刷新中...' : '刷新实时排行'}
        </button>
      </section>

      {refreshError && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-950/25 px-3 py-2 text-[11px] text-amber-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>实时刷新失败（{refreshError}），已保留本地离线快照。</span>
        </div>
      )}

      {/* Sub-tabs & Filters */}
      <section className="flex flex-col gap-2">
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-[#0B111E] p-1 sm:w-fit sm:min-w-[340px]">
          {[
            { key: 'comps', label: `阵容排行 (${metaStats.compRankings.length})`, icon: Flame },
            { key: 'traits', label: `羁绊排行 (${metaStats.traitStats.length})`, icon: Shield },
            { key: 'units', label: `单卡排行 (${metaStats.unitStats.length})`, icon: Swords },
          ].map(({ key, label, icon: Icon }) => {
            const active = subTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSubTab(key as typeof subTab)}
                className={`flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
                  active
                    ? 'bg-[#C8AA6E] text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            {(['ALL', 'S', 'A', 'B', 'C'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTierFilter(t)}
                className={`rounded-md border px-2 py-1 text-[11px] font-bold transition ${
                  tierFilter === t
                    ? 'border-[#C8AA6E] bg-[#C8AA6E]/20 text-[#F0E6D2]'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                {t === 'ALL' ? '全部' : t}
              </button>
            ))}
          </div>

          {subTab === 'units' && (
            <>
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {[0, 1, 2, 3, 4, 5, 7].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setUnitCostFilter(c)}
                    className={`shrink-0 rounded-md border px-2 py-1 text-[10.5px] font-semibold transition ${
                      unitCostFilter === c
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                        : 'border-slate-800 bg-slate-900/70 text-slate-400'
                    }`}
                  >
                    {c === 0 ? '全费' : `${c}G`}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                {[
                  { k: 'all', l: '全定位' },
                  { k: 'carry', l: '输出C' },
                  { k: 'tank', l: '坦克' },
                ].map((r) => (
                  <button
                    key={r.k}
                    type="button"
                    onClick={() => setUnitRoleFilter(r.k as typeof unitRoleFilter)}
                    className={`rounded-md border px-2 py-1 text-[10.5px] font-semibold transition ${
                      unitRoleFilter === r.k
                        ? 'border-fuchsia-400 bg-fuchsia-500/20 text-fuchsia-200'
                        : 'border-slate-800 bg-slate-900/70 text-slate-400'
                    }`}
                  >
                    {r.l}
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="relative flex-1 min-w-[160px] max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                subTab === 'comps'
                  ? '搜索阵容/英雄/羁绊...'
                  : subTab === 'traits'
                  ? '搜索羁绊名...'
                  : '搜索英雄/羁绊...'
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-900 py-1.5 pl-8 pr-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#C8AA6E] focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Tab Content: Comps */}
      {subTab === 'comps' && (
        <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
          {filteredComps.map((comp) => {
            const coreSet = new Set([...comp.coreCarryIds, ...comp.coreTankIds]);
            return (
              <article
                key={comp.id}
                className="gold-panel flex flex-col gap-2.5 rounded-xl p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${getTierBadgeClass(
                        comp.tier
                      )}`}
                    >
                      {comp.tier}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="truncate text-sm font-bold text-white">
                          {comp.name}
                        </h3>
                        <span className="rounded border border-slate-700 bg-slate-800/80 px-1.5 py-0 text-[9.5px] text-slate-300">
                          {comp.levelling}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10.5px] text-slate-400">
                        <span>
                          均排 <b className="text-emerald-300">{comp.avgPlace.toFixed(2)}</b>
                        </span>
                        <span>
                          前四 <b className="text-cyan-300">{(comp.top4Rate * 100).toFixed(1)}%</b>
                        </span>
                        <span>
                          吃鸡 <b className="text-amber-300">{(comp.winRate * 100).toFixed(1)}%</b>
                        </span>
                        <span className="hidden sm:inline">
                          选取 <b className="text-slate-200">{comp.pickRate.toFixed(2)}</b>
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onApplyCoreFromComp(comp)}
                    className="flex shrink-0 items-center gap-1 rounded-lg border border-fuchsia-400/55 bg-fuchsia-500/15 px-2 py-1 text-[10.5px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/25 transition"
                  >
                    <span>用此双C双坦</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>

                {/* Units row */}
                <div className="flex flex-wrap gap-1.5">
                  {comp.unitIds.map((uid) => {
                    const champ = CHAMPION_BY_ID.get(uid);
                    if (!champ) return null;
                    const isCore = coreSet.has(uid);
                    const isCarry = comp.coreCarryIds.includes(uid);
                    return (
                      <div
                        key={uid}
                        className="relative flex flex-col items-center w-10"
                        title={`${champ.name} (${champ.cost}G · ${champ.traits.join('/')})`}
                      >
                        <img
                          src={champ.avatarUrl}
                          alt={champ.name}
                          className={`h-9 w-9 rounded-md border-2 object-cover ${
                            isCore
                              ? isCarry
                                ? 'border-fuchsia-400 shadow-[0_0_8px_rgba(232,121,249,0.4)]'
                                : 'border-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.35)]'
                              : getCostBorderClass(champ.cost)
                          }`}
                          loading="lazy"
                        />
                        {isCore && (
                          <span
                            className={`absolute -top-1 -right-0.5 rounded px-0.5 text-[7.5px] font-bold leading-tight text-slate-950 ${
                              isCarry ? 'bg-fuchsia-300' : 'bg-amber-300'
                            }`}
                          >
                            {isCarry ? 'C' : '坦'}
                          </span>
                        )}
                        <span className="mt-0.5 w-full truncate text-center text-[8.5px] text-slate-300">
                          {champ.name}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Traits + Builds */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
                  <div className="flex flex-wrap gap-1">
                    {comp.traits.slice(0, 6).map((t) => (
                      <span
                        key={`${t.name}-${t.count}`}
                        className="rounded border border-slate-700/80 bg-slate-900/90 px-1.5 py-0.5 text-[9.5px] text-slate-200"
                      >
                        <b className="text-[#F0E6D2] mr-0.5">{t.count}</b>
                        {t.name}
                      </span>
                    ))}
                  </div>
                  {comp.builds.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {comp.builds.slice(0, 2).map((b) => {
                        const champ = CHAMPION_BY_ID.get(b.unitId);
                        if (!champ) return null;
                        return (
                          <div
                            key={b.unitId}
                            className="flex items-center gap-1 rounded bg-slate-900/90 px-1.5 py-0.5 text-[9px] text-slate-300 border border-slate-800"
                          >
                            <span className="text-slate-400">{champ.name}:</span>
                            {b.items.map((itemName) => {
                              const item = ITEM_BY_NAME.get(itemName);
                              return item ? (
                                <img
                                  key={itemName}
                                  src={item.iconUrl}
                                  alt={itemName}
                                  title={itemName}
                                  className="h-3.5 w-3.5 rounded-sm"
                                />
                              ) : (
                                <span key={itemName} className="truncate max-w-[44px]">
                                  {itemName}
                                </span>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Tab Content: Traits */}
      {subTab === 'traits' && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTraits.map((t) => {
            const meta = TRAIT_BY_NAME.get(t.traitName);
            const barPct = Math.max(8, Math.min(100, ((5.2 - t.smoothedAvg) / 1.8) * 100));
            return (
              <div
                key={t.traitApi}
                className="gold-panel flex flex-col gap-1.5 rounded-xl px-3 py-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[11px] font-extrabold ${getTierBadgeClass(
                        t.tier
                      )}`}
                    >
                      {t.tier}
                    </span>
                    {meta && (
                      <img
                        src={meta.iconUrl}
                        alt={t.traitName}
                        className="h-5 w-5 shrink-0 object-contain opacity-90"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-white">
                        {t.breakpoint} {t.traitName}
                      </div>
                      <div className="text-[9.5px] text-slate-400">
                        样本 {t.games.toLocaleString()}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-extrabold text-emerald-300">
                      {t.avgPlace.toFixed(2)}
                    </div>
                    <div className="text-[9.5px] text-slate-400">
                      前四 {(t.top4Rate * 100).toFixed(1)}%
                    </div>
                  </div>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${barPct}%`,
                      background:
                        t.tier === 'S'
                          ? 'linear-gradient(90deg, #f43f5e, #f59e0b)'
                          : t.tier === 'A'
                          ? 'linear-gradient(90deg, #fbbf24, #34d399)'
                          : 'linear-gradient(90deg, #38bdf8, #64748b)',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tab Content: Units */}
      {subTab === 'units' && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {filteredUnits.map((u) => {
            const champ = CHAMPION_BY_ID.get(u.unitId);
            const isTank = Boolean(champ && (champ.role.includes('坦克') || champ.name === '努努和威朗普'));
            return (
              <div
                key={u.unitId}
                className="gold-panel flex items-center justify-between gap-2 rounded-xl px-3 py-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px] font-extrabold ${getTierBadgeClass(
                      u.tier
                    )}`}
                  >
                    {u.tier}
                  </span>
                  {champ && (
                    <img
                      src={champ.avatarUrl}
                      alt={u.name}
                      className={`h-9 w-9 shrink-0 rounded-md border object-cover ${getCostBorderClass(
                        u.cost
                      )}`}
                      loading="lazy"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-bold text-white">{u.name}</span>
                      <span className="text-[9.5px] text-amber-300">{u.cost}G</span>
                    </div>
                    <div className="text-[9.5px] text-slate-400">
                      均排 <b className="text-emerald-300">{u.avgPlace.toFixed(2)}</b> · 前四{' '}
                      {(u.top4Rate * 100).toFixed(1)}%
                    </div>
                  </div>
                </div>

                {u.cost >= 3 && u.name !== '纳什男爵' && (
                  <button
                    type="button"
                    onClick={() => onPinUnitAsCore(u.unitId, isTank ? 'tank' : 'carry')}
                    className={`shrink-0 rounded-md border px-2 py-1 text-[10px] font-semibold transition ${
                      isTank
                        ? 'border-amber-500/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                        : 'border-fuchsia-500/45 bg-fuchsia-500/15 text-fuchsia-200 hover:bg-fuchsia-500/25'
                    }`}
                  >
                    {isTank ? '设为坦' : '设为C'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
