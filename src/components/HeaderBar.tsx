import { useState } from 'react';
import {
  Music2,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShieldOff,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { NON_UNIQUE_TRAITS, S19_DATA } from '../data/dataset';
import { COLLAB_TRAIT_NAME } from '../engine/traits';
import type { EmblemMap } from '../engine/types';

interface HeaderBarProps {
  activeView: 'planner' | 'rankings';
  onChangeActiveView: (view: 'planner' | 'rankings') => void;
  useMetaStrength: boolean;
  onToggleUseMetaStrength: () => void;
  inspirationCount: number;
  onChangeInspiration: (next: number) => void;
  emblems: EmblemMap;
  onChangeEmblems: (next: EmblemMap) => void;
  excludeHardUnlocks: boolean;
  onToggleExcludeHardUnlocks: () => void;
  computeMs: number;
}

export function HeaderBar({
  activeView,
  onChangeActiveView,
  useMetaStrength,
  onToggleUseMetaStrength,
  inspirationCount,
  onChangeInspiration,
  emblems,
  onChangeEmblems,
  excludeHardUnlocks,
  onToggleExcludeHardUnlocks,
  computeMs,
}: HeaderBarProps) {
  const [showEmblemModal, setShowEmblemModal] = useState(false);

  const totalEmblems = Object.values(emblems).reduce((a, b) => a + b, 0);
  const progressPct = Math.min(100, (inspirationCount / 20) * 100);
  const nextDrop = 7 - (inspirationCount % 7);
  const sonaReady = inspirationCount >= 20;

  const adjustableTraits = NON_UNIQUE_TRAITS.filter(
    (t) => t.name !== COLLAB_TRAIT_NAME
  );

  const updateEmblem = (traitName: string, delta: number) => {
    const nextQty = Math.max(0, Math.min(3, (emblems[traitName] || 0) + delta));
    const next = { ...emblems };
    if (nextQty === 0) delete next[traitName];
    else next[traitName] = nextQty;
    onChangeEmblems(next);
  };

  return (
    <>
      <header className="lg:sticky top-0 z-40 border-b border-[#C8AA6E]/25 bg-[#090D16]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-3 px-3 py-3 sm:px-4 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-3 lg:py-2.5">
          {/* Row 1: Brand + View Switcher */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2 lg:flex-row">
            <div className="flex min-w-0 items-center gap-3 lg:gap-2.5">
              <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg p-[1.5px] prismatic-border shadow-lg lg:h-10 lg:w-10">
                <div className="flex h-full w-full items-center justify-center rounded-[6.5px] bg-[#0B1120]">
                  <Music2 className="h-6 w-6 text-[#F0E6D2] lg:h-5 lg:w-5" />
                </div>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 lg:gap-1.5">
                  <h1 className="truncate text-[30px] font-bold leading-tight tracking-wide prismatic-text lg:text-lg">
                    云顶 S19 助手
                  </h1>
                  <span className="hidden sm:inline rounded border border-[#C8AA6E]/40 bg-[#C8AA6E]/10 px-1.5 py-0.5 text-xs font-semibold text-[#F0E6D2] lg:text-[10px]">
                    {S19_DATA.season} · v{S19_DATA.version}
                  </span>
                </div>
                <p className="hidden md:block text-xs text-slate-400 lg:text-[11px]">
                  合奏 107 · 双C双坦核心定阵 · 版本强度校准（计算 {computeMs}ms）
                </p>
              </div>
            </div>

            {/* Primary View Switcher */}
            <div className="grid w-full shrink-0 grid-cols-2 items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#0D1526] p-1 sm:flex sm:w-auto lg:gap-1 lg:rounded-lg lg:p-0.5">
              <button
                type="button"
                onClick={() => onChangeActiveView('planner')}
                className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2.5 text-[24px] font-bold transition lg:gap-1 lg:rounded-md lg:px-2.5 lg:py-1 lg:text-[11px] ${
                  activeView === 'planner'
                    ? 'bg-[#C8AA6E] text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sparkles className="h-5 w-5 shrink-0 lg:h-3 lg:w-3" />
                合奏规划
              </button>
              <button
                type="button"
                onClick={() => onChangeActiveView('rankings')}
                className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2.5 text-[24px] font-bold transition lg:gap-1 lg:rounded-md lg:px-2.5 lg:py-1 lg:text-[11px] ${
                  activeView === 'rankings'
                    ? 'bg-[#C8AA6E] text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <TrendingUp className="h-5 w-5 shrink-0 lg:h-3 lg:w-3" />
                版本强度榜
              </button>
            </div>
          </div>

          {/* Inspiration Progress Tracker */}
          {activeView === 'planner' && (
            <div className="flex min-w-0 flex-1 flex-col gap-2 rounded-xl border border-cyan-500/25 bg-[#0E1729]/90 px-3 py-2.5 md:min-w-[260px] md:max-w-[430px] lg:gap-1 lg:rounded-lg lg:py-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[26px] font-semibold text-cyan-300 lg:gap-1 lg:text-xs">
                  <Sparkles className="h-6 w-6 lg:h-3.5 lg:w-3.5" />
                  灵光
                  <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-cyan-200 lg:px-1.5 lg:py-0">
                    {inspirationCount}/20
                  </span>
                </span>
                <span className="text-[22px] text-slate-300 lg:text-[11px] lg:text-slate-400">
                  {sonaReady ? (
                    <span className="font-semibold text-emerald-400">
                      已满20 · 高费实战
                    </span>
                  ) : (
                    <>
                      距免费牌差 <b className="text-amber-300">{nextDrop}</b> 次
                    </>
                  )}
                </span>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center lg:gap-2">
                <div className="relative h-3.5 w-full overflow-hidden rounded-full bg-slate-800 sm:flex-1 lg:h-2">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${progressPct}%`,
                      background: sonaReady
                        ? 'linear-gradient(90deg, #10b981, #0ac8b9)'
                        : 'linear-gradient(90deg, #38bdf8, #c084fc, #f472b6)',
                    }}
                  />
                  <span className="absolute top-0 bottom-0 left-[35%] w-[1px] bg-white/30" />
                  <span className="absolute top-0 bottom-0 left-[70%] w-[1px] bg-white/30" />
                </div>
                <div className="grid w-full shrink-0 grid-cols-5 items-center gap-1.5 sm:flex sm:w-auto lg:gap-1">
                  {[1, 3, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => onChangeInspiration(Math.min(40, inspirationCount + n))}
                      className="rounded-lg border border-cyan-500/35 bg-cyan-500/10 py-2 text-[24px] font-bold text-cyan-200 transition hover:bg-cyan-500/25 sm:px-3 lg:rounded lg:px-1.5 lg:py-0.5 lg:text-[10px]"
                      title={`增加 ${n} 次灵光一闪`}
                    >
                      +{n}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => onChangeInspiration(sonaReady ? 0 : 20)}
                    className={`rounded-lg border py-2 text-[22px] font-bold transition sm:px-3 lg:rounded lg:px-1.5 lg:py-0.5 lg:text-[10px] ${
                      sonaReady
                        ? 'border-emerald-400/70 bg-emerald-500/25 text-emerald-200'
                        : 'border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/30'
                    }`}
                  >
                    满20
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeInspiration(0)}
                    className="flex items-center justify-center rounded-lg border border-slate-700 bg-slate-800/80 py-2.5 text-slate-300 transition hover:text-white sm:px-3 lg:rounded lg:p-1 lg:text-slate-400"
                    title="重置灵光进度"
                    aria-label="重置灵光进度"
                  >
                    <RotateCcw className="h-6 w-6 lg:h-3 lg:w-3" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Right controls */}
          <div className="grid w-full grid-cols-3 items-center gap-1.5 sm:flex sm:w-auto sm:flex-wrap sm:gap-2 lg:gap-1.5">
            <button
              type="button"
              onClick={onToggleUseMetaStrength}
              className={`flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg border px-2 py-2 text-[20px] font-medium transition sm:px-3.5 sm:text-[24px] lg:px-2 lg:py-1 lg:text-[11px] ${
                useMetaStrength
                  ? 'border-cyan-500/50 bg-cyan-500/10 text-cyan-200'
                  : 'border-slate-700 bg-[#131C2E] text-slate-400 hover:text-slate-200'
              }`}
              title="开启时会将 MetaTFT 当前版本单卡/羁绊强度作为校准加权融入配阵"
            >
              <TrendingUp className="h-4 w-4 shrink-0 sm:h-5 sm:w-5 lg:h-3.5 lg:w-3.5" />
              <span className="sm:hidden">{useMetaStrength ? '校准' : '原版'}</span>
              <span className="hidden sm:inline">{useMetaStrength ? '强度校准' : '无校准'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowEmblemModal(true)}
              className={`flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg border px-2 py-2 text-[20px] font-medium transition sm:px-3.5 sm:text-[24px] lg:px-2 lg:py-1 lg:text-[11px] ${
                totalEmblems > 0
                  ? 'border-[#C8AA6E] bg-[#C8AA6E]/15 text-[#F0E6D2]'
                  : 'border-slate-700 bg-[#131C2E] text-slate-300 hover:border-[#C8AA6E]/60'
              }`}
            >
              <Plus className="h-4 w-4 shrink-0 text-[#C8AA6E] sm:h-5 sm:w-5 lg:h-3.5 lg:w-3.5" />
              纹章
              {totalEmblems > 0 && (
                <span className="rounded-full bg-[#C8AA6E] px-1.5 py-0 text-[18px] font-bold text-slate-950 sm:px-2 sm:text-[20px] lg:px-1.5 lg:text-[9.5px]">
                  {totalEmblems}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleExcludeHardUnlocks}
              className={`flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg border px-2 py-2 text-[20px] font-medium transition sm:px-3.5 sm:text-[24px] lg:px-2 lg:py-1 lg:text-[11px] ${
                excludeHardUnlocks
                  ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/50 bg-amber-500/10 text-amber-300'
              }`}
              title="开启时自动避开难解锁弈子"
            >
              {excludeHardUnlocks ? (
                <ShieldCheck className="h-4 w-4 shrink-0 sm:h-5 sm:w-5 lg:h-3.5 lg:w-3.5" />
              ) : (
                <ShieldOff className="h-4 w-4 shrink-0 sm:h-5 sm:w-5 lg:h-3.5 lg:w-3.5" />
              )}
              <span className="sm:hidden">
                {excludeHardUnlocks ? '排难' : '全卡'}
              </span>
              <span className="hidden sm:inline">
                {excludeHardUnlocks ? '已排除难解锁' : '含高难解锁'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Emblem Modal */}
      {showEmblemModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-4"
          onClick={() => setShowEmblemModal(false)}
        >
          <div
            className="gold-panel w-full max-w-2xl rounded-xl p-4 sm:p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[28px] font-bold leading-snug text-[#F0E6D2] lg:text-base">
                  配置当局已有非单人羁绊纹章
                </h2>
                <p className="mt-1 text-[22px] text-slate-400 lg:mt-0 lg:text-xs">
                  纹章会实时计入所有阶段的羁绊激活数与 9 级解锁史密奇的 9 羁绊判定（合奏无纹章）
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEmblemModal(false)}
                className="shrink-0 rounded-lg border border-slate-700 p-2.5 text-slate-400 hover:text-white lg:p-1.5"
              >
                <X className="h-6 w-6 lg:h-4 lg:w-4" />
              </button>
            </div>

            <div className="grid max-h-[58vh] grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3 lg:gap-2">
              {adjustableTraits.map((trait) => {
                const qty = emblems[trait.name] || 0;
                return (
                  <div
                    key={trait.id}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-3 transition lg:px-2.5 lg:py-2 ${
                      qty > 0
                        ? 'border-[#C8AA6E]/70 bg-[#C8AA6E]/10'
                        : 'border-slate-800 bg-slate-900/60'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3 lg:gap-2">
                      <img
                        src={trait.iconUrl}
                        alt={trait.name}
                        className="h-9 w-9 shrink-0 opacity-90 lg:h-5 lg:w-5"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-[26px] font-medium text-slate-100 lg:text-xs">
                          {trait.name}
                        </div>
                        <div className="text-[20px] text-slate-400 lg:text-[10px]">
                          {trait.breakpoints.join('/')}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 lg:gap-1">
                      <button
                        type="button"
                        onClick={() => updateEmblem(trait.name, -1)}
                        disabled={qty === 0}
                        className="h-11 w-11 rounded-lg border border-slate-700 text-[26px] text-slate-300 disabled:opacity-30 hover:bg-slate-800 lg:h-5 lg:w-5 lg:rounded lg:text-xs"
                      >
                        -
                      </button>
                      <span className="w-8 text-center text-[26px] font-bold text-[#F0E6D2] lg:w-4 lg:text-xs">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateEmblem(trait.name, 1)}
                        className="h-11 w-11 rounded-lg border border-[#C8AA6E]/50 bg-[#C8AA6E]/15 text-[26px] text-[#F0E6D2] hover:bg-[#C8AA6E]/30 lg:h-5 lg:w-5 lg:rounded lg:text-xs"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onChangeEmblems({})}
                className="text-[24px] text-slate-400 transition hover:text-rose-400 lg:text-xs"
              >
                清空所有纹章
              </button>
              <button
                type="button"
                onClick={() => setShowEmblemModal(false)}
                className="rounded-lg bg-[#C8AA6E] px-6 py-3 text-[24px] font-bold text-slate-950 transition hover:bg-[#F0E6D2] lg:px-4 lg:py-1.5 lg:text-xs"
              >
                完成并重算路线
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
