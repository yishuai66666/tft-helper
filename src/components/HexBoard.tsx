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
    <section className="gold-panel flex flex-col gap-2.5 rounded-xl p-2.5 sm:gap-3 sm:p-4">
      {/* Board Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] sm:text-xs font-medium text-[#F0E6D2]">{stageDescription}</p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10.5px] sm:text-[11px] text-slate-400">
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
                <span className="rounded border border-slate-700/80 bg-slate-900/70 px-1.5 py-0.5 text-[10px] sm:text-[10.5px] text-slate-300">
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
            className="flex items-center gap-1 rounded-lg border border-fuchsia-400/50 bg-fuchsia-500/15 px-2.5 py-1 text-xs font-semibold text-fuchsia-200 hover:bg-fuchsia-500/25 transition"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            恢复引擎推荐
          </button>
        )}
      </div>

      {/* 4x7 Hex Grid (fits 360px phone cleanly without horizontal scroll) */}
      <div className="relative overflow-hidden rounded-xl border border-slate-800/90 bg-[#080C15]/90 px-1 py-2.5 sm:p-5">
        {/* Subtle arena labels */}
        <div className="mb-1.5 sm:mb-2 flex items-center justify-between text-[9px] sm:text-[10px] tracking-widest uppercase text-slate-600 px-1 sm:px-2">
          <span>↑ 敌方 / 前排承伤线</span>
          <span className="text-[#C8AA6E]/60">HEX BOARD</span>
        </div>

        <div className="mx-auto flex flex-col gap-1 sm:gap-1.5 w-fit">
          {ROWS.map((row) => {
            const isOffset = row % 2 === 1;
            return (
              <div
                key={row}
                className={`flex items-center gap-1 sm:gap-2 ${
                  isOffset ? 'pl-[23px] min-[390px]:pl-[25px] sm:pl-[44px]' : ''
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
                      className={`group relative h-[48px] w-[42px] min-[390px]:h-[52px] min-[390px]:w-[46px] sm:h-[86px] sm:w-[78px] shrink-0 focus:outline-none transition-transform duration-150 ${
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
                      <div className="hex-clip absolute inset-[2px] sm:inset-[2.5px] bg-[#0F1729] overflow-hidden flex items-center justify-center">
                        {placed ? (
                          <>
                            <img
                              src={placed.champion.avatarUrl}
                              alt={placed.champion.name}
                              className="h-full w-full object-cover scale-105"
                            />
                            <div className="absolute inset-x-0 bottom-0 h-5 sm:h-8 bg-gradient-to-t from-black/95 via-black/65 to-transparent" />
                            <span className="absolute bottom-1 sm:bottom-2.5 inset-x-0.5 sm:inset-x-1 truncate text-center text-[8px] min-[390px]:text-[8.5px] sm:text-[10px] font-bold text-white drop-shadow leading-tight">
                              {placed.champion.name}
                            </span>
                          </>
                        ) : (
                          <span className="text-[8px] sm:text-[9px] text-slate-700 group-hover:text-slate-400">
                            {selectedHex ? '放' : ''}
                          </span>
                        )}
                      </div>

                      {/* Top badges on occupied hex */}
                      {placed && (
                        <>
                          {/* Cost pill */}
                          <span
                            className="absolute -top-0.5 sm:top-0.5 left-1/2 -translate-x-1/2 rounded-full border border-black/40 px-1 sm:px-1.5 py-0 text-[7px] sm:text-[9px] font-extrabold text-white shadow leading-tight"
                            style={{
                              backgroundColor: getCostHexStroke(placed.champion.cost),
                            }}
                          >
                            {placed.champion.cost}G
                          </span>
                          {/* Collab sparkle */}
                          {placed.isCollab && (
                            <span
                              className="absolute top-1.5 right-0 sm:top-2.5 sm:right-0.5 flex h-3 w-3 sm:h-4 sm:w-4 items-center justify-center rounded-full bg-fuchsia-600 text-white shadow"
                              title="本局合奏弈子"
                            >
                              <Sparkles className="h-2 w-2 sm:h-2.5 sm:w-2.5" />
                            </span>
                          )}
                          {/* Unlock lock */}
                          {unlock &&
                            placed.champion.name !== '史密奇' &&
                            placed.champion.name !== '娑娜' && (
                              <span
                                className="absolute top-1.5 left-0 sm:top-2.5 sm:left-0.5 flex h-3 w-3 sm:h-4 sm:w-4 items-center justify-center rounded-full bg-purple-700 text-white shadow"
                                title={`需解锁：${unlock.condition}`}
                              >
                                <Lock className="h-1.5 w-1.5 sm:h-2.5 sm:w-2.5" />
                              </span>
                            )}
                          {/* Item holder role badge */}
                          {roleBadge && (
                            <span
                              className={`absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded border px-0.5 sm:px-1 py-0 text-[7px] sm:text-[8.5px] font-bold shadow leading-tight ${roleBadge.className}`}
                            >
                              <span className="sm:hidden">
                                {roleBadge.label.replace('装', '')}
                              </span>
                              <span className="hidden sm:inline">{roleBadge.label}</span>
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

        <div className="mt-2 sm:mt-2.5 flex items-center justify-between text-[9px] sm:text-[10px] tracking-widest uppercase text-slate-600 px-1 sm:px-2">
          <span>↓ 己方 / 后排输出保护线</span>
          <span className="flex items-center gap-2 sm:gap-3 normal-case tracking-normal text-slate-500">
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full bg-fuchsia-500" />
              合奏
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full bg-purple-600" />
              需解锁
            </span>
          </span>
        </div>
      </div>

      {/* Selected Champion Inspector */}
      {activeUnit ? (
        <div className="flex flex-col gap-2 rounded-lg border border-[#C8AA6E]/35 bg-[#0D1526] p-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <img
              src={activeUnit.champion.avatarUrl}
              alt={activeUnit.champion.name}
              className={`h-14 w-14 shrink-0 rounded-lg border-2 object-cover ${getCostBorderClass(
                activeUnit.champion.cost
              )}`}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-white">
                  {activeUnit.champion.name}
                </h3>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                  {activeUnit.champion.cost}费
                </span>
                <span className="text-[11px] text-slate-400">
                  {activeUnit.champion.role} · 射程 {activeUnit.champion.attackRange}
                </span>
                {activeUnit.isCollab && (
                  <span className="rounded-full bg-fuchsia-500/20 px-2 py-0.5 text-[10px] font-bold text-fuchsia-300 border border-fuchsia-400/40">
                    合奏
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap gap-1">
                {activeUnit.champion.traits.map((t) => (
                  <span
                    key={t}
                    className="rounded border border-slate-700 bg-slate-800/80 px-1.5 py-0.5 text-[10px] text-slate-200"
                  >
                    {t}
                  </span>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300 line-clamp-3">
                <b className="text-[#F0E6D2]">{activeUnit.champion.skillName}：</b>
                {activeUnit.champion.skillDesc}
              </p>
              {UNLOCK_CONDITIONS[activeUnit.champion.name] && (
                <p className="mt-1 text-[11px] text-purple-300">
                  <Lock className="inline h-3 w-3 mr-1" />
                  解锁条件：{UNLOCK_CONDITIONS[activeUnit.champion.name].condition}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:flex-col">
            <button
              type="button"
              onClick={() => {
                setReplacingUnit(activeUnit.champion);
                setReplaceQuery('');
              }}
              className="flex items-center gap-1 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-2.5 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 transition"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              替换此棋子
            </button>
            <button
              type="button"
              onClick={() => setSelectedHex(null)}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs text-slate-400 hover:text-white"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              取消选中
            </button>
          </div>
        </div>
      ) : (
        /* Compact Team Roster Bar (Team Planner strip) */
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0B111E] px-3 py-2">
          <span className="text-[11px] font-semibold text-slate-400 mr-1">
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
                className={`flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] transition hover:bg-slate-800 ${getCostBorderClass(
                  p.champion.cost
                )} ${p.isCollab ? 'bg-fuchsia-950/30' : 'bg-slate-900/80'}`}
              >
                <img
                  src={p.champion.avatarUrl}
                  alt={p.champion.name}
                  className="h-4 w-4 rounded-sm object-cover"
                />
                <span className="text-slate-100">{p.champion.name}</span>
              </button>
            ))}
        </div>
      )}

      {/* Replace Champion Modal */}
      {replacingUnit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setReplacingUnit(null)}
        >
          <div
            className="gold-panel w-full max-w-xl rounded-xl p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#F0E6D2]">
                替换【{replacingUnit.name}】为其他弈子（实时重算羁绊）
              </h3>
              <button
                type="button"
                onClick={() => setReplacingUnit(null)}
                className="rounded border border-slate-700 p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                autoFocus
                value={replaceQuery}
                onChange={(e) => setReplaceQuery(e.target.value)}
                placeholder="输入英雄名、拼音或羁绊..."
                className="w-full rounded-lg border border-slate-700 bg-slate-900 py-1.5 pl-8 pr-3 text-xs text-slate-100 focus:border-[#C8AA6E] focus:outline-none"
              />
            </div>
            <div className="grid max-h-[50vh] grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-3">
              {replaceCandidates.map((cand) => (
                <button
                  key={cand.id}
                  type="button"
                  onClick={() => {
                    onReplaceUnit(replacingUnit.id, cand);
                    setReplacingUnit(null);
                    setSelectedHex(null);
                  }}
                  className={`flex items-center gap-2 rounded-lg border p-1.5 text-left transition hover:bg-slate-800 ${getCostBorderClass(
                    cand.cost
                  )} bg-slate-900/70`}
                >
                  <img
                    src={cand.avatarUrl}
                    alt={cand.name}
                    className="h-8 w-8 rounded object-cover"
                  />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-white">
                      {cand.name}
                    </div>
                    <div className="truncate text-[10px] text-slate-400">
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
