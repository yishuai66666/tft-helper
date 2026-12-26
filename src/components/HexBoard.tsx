import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Lock,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { CHAMPIONS } from '../data/dataset';
import { CHAMPION_ALIASES, UNLOCK_CONDITIONS } from '../data/s19Meta';
import type { Champion, CompCoreSummary, HexCoord, PlacedUnit } from '../engine/types';
import { getCostBorderClass, getCostHexStroke, getRoleBadge } from './uiUtils';

interface HexBoardProps {
  placedUnits: PlacedUnit[];
  stageDescription: string;
  targetLevel: number;
  frontlineCount: number;
  backlineCount: number;
  totalCost: number;
  coreSummary?: CompCoreSummary;
  hasCustomOverride: boolean;
  onSwapPositions: (a: HexCoord, b: HexCoord) => void;
  onReplaceUnit: (oldChampId: string, newChamp: Champion) => void;
  onResetCustom: () => void;
}

const ROWS = [0, 1, 2, 3];
const COLS = [0, 1, 2, 3, 4, 5, 6];

export function HexBoard({
  placedUnits,
  stageDescription,
  targetLevel,
  frontlineCount,
  backlineCount,
  totalCost,
  coreSummary,
  hasCustomOverride,
  onSwapPositions,
  onReplaceUnit,
  onResetCustom,
}: HexBoardProps) {
  const [selectedHex, setSelectedHex] = useState<HexCoord | null>(null);
  const [replacingUnit, setReplacingUnit] = useState<Champion | null>(null);
  const [replaceQuery, setReplaceQuery] = useState('');

  const byCoord = useMemo(() => {
    const map = new Map<string, PlacedUnit>();
    for (const p of placedUnits) {
      map.set(`${p.coord.row},${p.coord.col}`, p);
    }
    return map;
  }, [placedUnits]);

  const activeUnit = selectedHex
    ? byCoord.get(`${selectedHex.row},${selectedHex.col}`) || null
    : null;

  const existingIds = useMemo(
    () => new Set(placedUnits.map((p) => p.champion.id)),
    [placedUnits]
  );

  const replaceCandidates = useMemo(() => {
    if (!replacingUnit) return [];
    const q = replaceQuery.trim().toLowerCase();
    return CHAMPIONS.filter((c) => {
      if (existingIds.has(c.id)) return false;
      if (!q) return true;
      const alias = (CHAMPION_ALIASES[c.name] || '').toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.enName.toLowerCase().includes(q) ||
        alias.includes(q) ||
        c.traits.some((t) => t.toLowerCase().includes(q))
      );
    }).slice(0, 30);
  }, [replacingUnit, replaceQuery, existingIds]);

  const handleHexClick = (coord: HexCoord) => {
    if (!selectedHex) {
      if (byCoord.has(`${coord.row},${coord.col}`)) {
        setSelectedHex(coord);
      }
      return;
    }
    if (selectedHex.row === coord.row && selectedHex.col === coord.col) {
      setSelectedHex(null);
      return;
    }
    onSwapPositions(selectedHex, coord);
    setSelectedHex(null);
  };

  return (
    <section className="gold-panel flex flex-col gap-3 rounded-xl p-3 sm:p-4">
      {/* Board Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pr-14 lg:pr-0">
        <div>
          <p className="text-[24px] font-medium leading-snug text-[#F0E6D2] lg:text-xs">{stageDescription}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[22px] text-slate-300 lg:mt-0.5 lg:text-[11px] lg:text-slate-400">
            <span>
              人口：<b className="text-slate-100">{placedUnits.length}</b>/{targetLevel}
            </span>
            <span>
              前排 <b className="text-amber-300">{frontlineCount}</b> · 后排{' '}
              <b className="text-cyan-300">{backlineCount}</b>
            </span>
            <span>
              总费：<b className="text-slate-100">{totalCost}G</b>
            </span>
            {coreSummary &&
              (coreSummary.coreTanks.length > 0 || coreSummary.coreCarries.length > 0) && (
                <span className="rounded border border-slate-700/80 bg-slate-900/70 px-2.5 py-0.5 text-[20px] text-slate-200 lg:px-1.5 lg:text-[10.5px] lg:text-slate-300">
                  双坦：
                  <b className="text-amber-300">
                    {coreSummary.coreTanks.map((c) => c.name).join('/') || '待补'}
                  </b>
                  {' · '}双C：
                  <b className="text-fuchsia-300">
                    {coreSummary.coreCarries.map((c) => c.name).join('/') || '待补'}
                  </b>{' '}
                  ({coreSummary.damageFocus})
                  {coreSummary.coreBuffedTraits.length > 0 && (
                    <span className="text-cyan-300/90">
                      {' '}
                      · 联动 {coreSummary.coreBuffedTraits.slice(0, 3).join('/')}
                    </span>
                  )}
                </span>
              )}
            <span className="hidden sm:inline text-slate-500">
              （点击棋子可交换站位或替换为任意棋子）
            </span>
          </div>
        </div>
        {hasCustomOverride && (
          <button
            type="button"
            onClick={onResetCustom}
            className="flex items-center gap-2 rounded-lg border border-fuchsia-400/50 bg-fuchsia-500/15 px-4 py-2 text-[22px] font-semibold text-fuchsia-200 transition hover:bg-fuchsia-500/25 lg:gap-1 lg:px-2.5 lg:py-1 lg:text-xs"
          >
            <RotateCcw className="h-5 w-5 lg:h-3.5 lg:w-3.5" />
            恢复引擎推荐
          </button>
        )}
      </div>

      <p className="text-center text-[20px] text-slate-400 sm:hidden">
        ← 可左右滑动查看完整站位 →
      </p>

      {/* 4x7 Hex Grid (horizontally scrollable on small phones so hexes stay readable) */}
      <div className="relative overflow-x-auto rounded-xl border border-slate-800/90 bg-[#080C15]/90 px-2 py-3 sm:p-5">
        <div className="mx-auto w-fit">
          {/* Subtle arena labels */}
          <div className="mb-2 flex items-center justify-between px-1 text-[16px] uppercase tracking-widest text-slate-400 sm:px-2 lg:text-[10px] lg:text-slate-600">
            <span>↑ 敌方 / 前排承伤线</span>
            <span className="text-[#C8AA6E]/70">HEX BOARD</span>
          </div>

          <div className="flex flex-col gap-1.5">
            {ROWS.map((row) => {
              const isOffset = row % 2 === 1;
              return (
                <div
                  key={row}
                  className={`flex items-center gap-1.5 sm:gap-2 ${
                    isOffset ? 'pl-[44px]' : ''
                  }`}
                >
                  {COLS.map((col) => {
                    const placed = byCoord.get(`${row},${col}`);
                    const isSelected =
                      selectedHex?.row === row && selectedHex?.col === col;
                    const roleBadge = placed
                      ? getRoleBadge(placed.itemHolderRole)
                      : null;
                    const unlock = placed
                      ? UNLOCK_CONDITIONS[placed.champion.name]
                      : undefined;

                    return (
                      <button
                        key={`${row},${col}`}
                        type="button"
                        onClick={() => handleHexClick({ row, col })}
                        className={`group relative h-[86px] w-[78px] shrink-0 transition-transform duration-150 focus:outline-none ${
                          placed ? 'hover:-translate-y-0.5 cursor-pointer' : 'cursor-pointer'
                        } ${isSelected ? 'scale-105 z-20' : ''}`}
                        title={
                          placed
                            ? `${placed.champion.name}（${placed.champion.cost}费）\n羁绊：${placed.champion.traits.join(
                                ' / '
                              )}${placed.isCollab ? ' · 合奏' : ''}\n定位：${
                                placed.champion.role
                              }`
                            : selectedHex
                            ? '点击移动至空格'
                            : ''
                        }
                      >
                        {/* Outer hex border */}
                        <div
                          className={`hex-clip absolute inset-0 transition-colors ${
                            isSelected
                              ? 'prismatic-border'
                              : placed?.isCollab
                              ? 'bg-gradient-to-br from-fuchsia-400 via-purple-500 to-cyan-400'
                              : placed
                              ? ''
                              : 'bg-slate-800/80 group-hover:bg-[#C8AA6E]/40'
                          }`}
                          style={
                            placed && !isSelected && !placed.isCollab
                              ? { backgroundColor: getCostHexStroke(placed.champion.cost) }
                              : undefined
                          }
                        />

                        {/* Inner hex fill */}
                        <div className="hex-clip absolute inset-[2.5px] flex items-center justify-center overflow-hidden bg-[#0F1729]">
                          {placed ? (
                            <>
                              <img
                                src={placed.champion.avatarUrl}
                                alt={placed.champion.name}
                                className="h-full w-full scale-105 object-cover"
                              />
                              <div className="absolute inset-x-0 bottom-0 h-9 bg-gradient-to-t from-black/95 via-black/70 to-transparent lg:h-8" />
                              <span className="absolute inset-x-0.5 bottom-2 truncate text-center text-[18px] font-bold leading-tight text-white drop-shadow lg:inset-x-1 lg:bottom-2.5 lg:text-[10px]">
                                {placed.champion.name}
                              </span>
                            </>
                          ) : (
                            <span className="text-[14px] text-slate-600 group-hover:text-slate-300 lg:text-[9px] lg:text-slate-700">
                              {selectedHex ? '放' : ''}
                            </span>
                          )}
                        </div>

                        {/* Top badges on occupied hex */}
                        {placed && (
                          <>
                            {/* Cost pill */}
                            <span
                              className="absolute top-0 left-1/2 -translate-x-1/2 rounded-full border border-black/40 px-1.5 py-0 text-[14px] font-extrabold leading-tight text-white shadow lg:top-0.5 lg:text-[9px]"
                              style={{
                                backgroundColor: getCostHexStroke(placed.champion.cost),
                              }}
                            >
                              {placed.champion.cost}G
                            </span>
                            {/* Collab sparkle */}
                            {placed.isCollab && (
                              <span
                                className="absolute top-2 right-0 flex h-5 w-5 items-center justify-center rounded-full bg-fuchsia-600 text-white shadow lg:top-2.5 lg:right-0.5 lg:h-4 lg:w-4"
                                title="本局合奏弈子"
                              >
                                <Sparkles className="h-3 w-3 lg:h-2.5 lg:w-2.5" />
                              </span>
                            )}
                            {/* Unlock lock */}
                            {unlock &&
                              placed.champion.name !== '史密奇' &&
                              placed.champion.name !== '娑娜' && (
                                <span
                                  className="absolute top-2 left-0 flex h-5 w-5 items-center justify-center rounded-full bg-purple-700 text-white shadow lg:top-2.5 lg:left-0.5 lg:h-4 lg:w-4"
                                  title={`需解锁：${unlock.condition}`}
                                >
                                  <Lock className="h-3 w-3 lg:h-2.5 lg:w-2.5" />
                                </span>
                              )}
                            {/* Role badge */}
                            {roleBadge && (
                              <span
                                className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded border px-1.5 py-0 text-[14px] font-bold leading-tight shadow lg:-bottom-1 lg:px-1 lg:text-[8.5px] ${roleBadge.className}`}
                              >
                                {roleBadge.label}
                              </span>
                            )}
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>

          <div className="mt-2.5 flex items-center justify-between px-1 text-[16px] uppercase tracking-widest text-slate-400 sm:px-2 lg:text-[10px] lg:text-slate-600">
            <span>↓ 己方 / 后排输出保护线</span>
            <span className="flex items-center gap-3 normal-case tracking-normal text-slate-300 lg:text-slate-500">
              <span className="flex items-center gap-1">
                <span className="h-3 w-3 rounded-full bg-fuchsia-500 lg:h-2.5 lg:w-2.5" />
                合奏
              </span>
              <span className="flex items-center gap-1">
                <span className="h-3 w-3 rounded-full bg-purple-600 lg:h-2.5 lg:w-2.5" />
                需解锁
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* Selected Champion Inspector */}
      {activeUnit ? (
        <div className="flex flex-col gap-3 rounded-xl border border-[#C8AA6E]/35 bg-[#0D1526] p-3.5 sm:flex-row sm:items-start sm:justify-between lg:rounded-lg lg:p-3">
          <div className="flex items-start gap-3">
            <img
              src={activeUnit.champion.avatarUrl}
              alt={activeUnit.champion.name}
              className={`h-20 w-20 shrink-0 rounded-xl border-2 object-cover lg:h-14 lg:w-14 lg:rounded-lg ${getCostBorderClass(
                activeUnit.champion.cost
              )}`}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-[28px] font-bold leading-tight text-white lg:text-sm">
                  {activeUnit.champion.name}
                </h3>
                <span className="rounded bg-slate-800 px-2.5 py-0.5 text-[20px] font-semibold text-amber-300 lg:px-1.5 lg:text-[10px]">
                  {activeUnit.champion.cost}费
                </span>
                <span className="text-[22px] text-slate-300 lg:text-[11px] lg:text-slate-400">
                  {activeUnit.champion.role} · 射程 {activeUnit.champion.attackRange}
                </span>
                {activeUnit.isCollab && (
                  <span className="rounded-full border border-fuchsia-400/40 bg-fuchsia-500/20 px-2.5 py-0.5 text-[20px] font-bold text-fuchsia-300 lg:px-2 lg:text-[10px]">
                    合奏
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5 lg:mt-1 lg:gap-1">
                {activeUnit.champion.traits.map((t) => (
                  <span
                    key={t}
                    className="rounded border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-[20px] text-slate-200 lg:px-1.5 lg:text-[10px]"
                  >
                    {t}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-[22px] leading-relaxed text-slate-300 line-clamp-3 lg:mt-1.5 lg:text-[11px]">
                <b className="text-[#F0E6D2]">{activeUnit.champion.skillName}：</b>
                {activeUnit.champion.skillDesc}
              </p>
              {UNLOCK_CONDITIONS[activeUnit.champion.name] && (
                <p className="mt-1.5 text-[22px] text-purple-300 lg:mt-1 lg:text-[11px]">
                  <Lock className="mr-1 inline h-5 w-5 lg:h-3 lg:w-3" />
                  解锁条件：{UNLOCK_CONDITIONS[activeUnit.champion.name].condition}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col">
            <button
              type="button"
              onClick={() => {
                setReplacingUnit(activeUnit.champion);
                setReplaceQuery('');
              }}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-4 py-2.5 text-[24px] font-semibold text-cyan-200 transition hover:bg-cyan-500/25 sm:flex-initial lg:gap-1 lg:px-2.5 lg:py-1.5 lg:text-xs"
            >
              <RefreshCw className="h-5 w-5 lg:h-3.5 lg:w-3.5" />
              替换此棋子
            </button>
            <button
              type="button"
              onClick={() => setSelectedHex(null)}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-[24px] text-slate-300 hover:text-white sm:flex-initial lg:gap-1 lg:px-2.5 lg:py-1.5 lg:text-xs lg:text-slate-400"
            >
              <ArrowLeftRight className="h-5 w-5 lg:h-3.5 lg:w-3.5" />
              取消选中
            </button>
          </div>
        </div>
      ) : (
        /* Compact Team Roster Bar (Team Planner strip) */
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-[#0B111E] px-3 py-3 lg:gap-1.5 lg:rounded-lg lg:py-2">
          <span className="mr-1 w-full text-[24px] font-semibold text-slate-300 sm:w-auto lg:text-[11px] lg:text-slate-400">
            当前阵容：
          </span>
          {placedUnits
            .slice()
            .sort((a, b) => b.champion.cost - a.champion.cost)
            .map((p) => (
              <button
                key={p.champion.id}
                type="button"
                onClick={() => setSelectedHex(p.coord)}
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[24px] transition hover:bg-slate-800 lg:gap-1 lg:rounded-md lg:px-1.5 lg:py-0.5 lg:text-[11px] ${getCostBorderClass(
                  p.champion.cost
                )} ${p.isCollab ? 'bg-fuchsia-950/30' : 'bg-slate-900/80'}`}
              >
                <img
                  src={p.champion.avatarUrl}
                  alt={p.champion.name}
                  className="h-9 w-9 rounded-md object-cover lg:h-4 lg:w-4 lg:rounded-sm"
                />
                <span className="text-slate-100">{p.champion.name}</span>
              </button>
            ))}
        </div>
      )}

      {/* Replace Champion Modal */}
      {replacingUnit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4"
          onClick={() => setReplacingUnit(null)}
        >
          <div
            className="gold-panel w-full max-w-xl rounded-xl p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-start justify-between gap-2">
              <h3 className="text-[28px] font-bold leading-snug text-[#F0E6D2] lg:text-sm">
                替换【{replacingUnit.name}】为其他弈子
              </h3>
              <button
                type="button"
                onClick={() => setReplacingUnit(null)}
                className="shrink-0 rounded-lg border border-slate-700 p-2.5 text-slate-400 hover:text-white lg:rounded lg:p-1"
              >
                <X className="h-6 w-6 lg:h-4 lg:w-4" />
              </button>
            </div>
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500 lg:left-2.5 lg:h-4 lg:w-4" />
              <input
                autoFocus
                value={replaceQuery}
                onChange={(e) => setReplaceQuery(e.target.value)}
                placeholder="输入英雄名、拼音或羁绊..."
                className="w-full rounded-lg border border-slate-700 bg-slate-900 py-2.5 pl-10 pr-3 text-[24px] text-slate-100 focus:border-[#C8AA6E] focus:outline-none lg:py-1.5 lg:pl-8 lg:text-xs"
              />
            </div>
            <div className="grid max-h-[55vh] grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3 lg:gap-1.5">
              {replaceCandidates.map((cand) => (
                <button
                  key={cand.id}
                  type="button"
                  onClick={() => {
                    onReplaceUnit(replacingUnit.id, cand);
                    setReplacingUnit(null);
                    setSelectedHex(null);
                  }}
                  className={`flex items-center gap-3 rounded-xl border bg-slate-900/70 p-2.5 text-left transition hover:bg-slate-800 lg:gap-2 lg:rounded-lg lg:p-1.5 ${getCostBorderClass(
                    cand.cost
                  )}`}
                >
                  <img
                    src={cand.avatarUrl}
                    alt={cand.name}
                    className="h-14 w-14 shrink-0 rounded-lg object-cover lg:h-8 lg:w-8 lg:rounded"
                  />
                  <div className="min-w-0">
                    <div className="truncate text-[26px] font-semibold text-white lg:text-xs">
                      {cand.name}
                    </div>
                    <div className="truncate text-[20px] text-slate-400 lg:text-[10px]">
                      {cand.cost}费 · {cand.traits.join('/')}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
